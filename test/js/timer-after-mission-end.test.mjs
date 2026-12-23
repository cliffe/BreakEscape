// Scenario timers stop once the mission is complete: concluded by the server through a task
// (ObjectivesManager.handleMissionConcluded), through the credits route (scenario-music-events playEntry),
// or a page load of a finished game (breakEscapeConfig.missionConcludedAt). A Cyber Aware episode keeps its
// timers. Drives the real ScenarioTimerDispatcher, ProgressBarTimers, ScenarioTimerUI, ObjectivesManager and
// scenario-music-events.
// Run with: node test/js/timer-after-mission-end.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { shimAim } from './helpers/aim-shim.mjs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
console.log = () => {};
console.warn = () => {};

const makeEmitter = () => {
    const subs = new Map();
    return {
        on(ev, fn) { if (!subs.has(ev)) subs.set(ev, new Set()); subs.get(ev).add(fn); },
        off(ev, fn) { subs.get(ev)?.delete(fn); },
        once(ev, fn) { const w = (p) => { this.off(ev, w); fn(p); }; this.on(ev, w); },
        emit(ev, payload) { for (const fn of [...(subs.get(ev) || [])]) fn(payload); }
    };
};

// Fake DOM, enough for the HUD widget
class El {
    constructor(tag) {
        this.tag = tag; this.style = {}; this.children = []; this.parentNode = null; this._text = ''; this.className = ''; this.id = '';
        const names = () => new Set(this.className.split(' ').filter(Boolean));
        const set = (s) => { this.className = [...s].join(' '); };
        this.classList = {
            add: (...c) => { const s = names(); c.forEach(x => s.add(x)); set(s); },
            remove: (...c) => { const s = names(); c.forEach(x => s.delete(x)); set(s); },
            contains: (c) => names().has(c)
        };
    }
    get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
    set textContent(v) { this._text = String(v); this.children = []; }
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
    removeChild(c) { this.children = this.children.filter(x => x !== c); return c; }
    remove() { this.parentNode?.removeChild(this); }
    setAttribute() {} removeAttribute() {}
    all(cls) { return this.children.flatMap(c => [...(c.classList.contains(cls) ? [c] : []), ...c.all(cls)]); }
    querySelector(sel) { return this.all(sel.slice(1))[0] || null; }
}
const resetDom = () => {
    const body = new El('body');
    const find = (el, id) => el.id === id ? el : el.children.map(c => find(c, id)).find(Boolean) || null;
    globalThis.document = { hidden: false, body, createElement: (t) => new El(t), getElementById: (id) => find(body, id), querySelector: () => null };
};
resetDom();
globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: makeEmitter() };

const literalUrl = dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
globalThis.__actions = [];
const applyUrl = dataUrl('export function applyActions(actions) { globalThis.__actions.push(...actions.map(x => x.type)); return []; }');
const D = await import(dataUrl(readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${literalUrl}'`)));
const { ScenarioTimerDispatcher } = D;
const { ProgressBarTimers } = await import(pathToFileURL(join(js, 'ui/progress-bar-timers.js')).href);
const { ScenarioTimerUI } = await import(dataUrl(readFileSync(join(js, 'ui/scenario-timer.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/parse-literal.js'").join(`'${literalUrl}'`)));
const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'))));

// scenario-music-events.js, real, with its music and conclude modules stubbed; a fresh copy each time
// (it keeps module state once an ending owns the music)
async function musicEvents() {
    const dir = mkdtempSync(join(tmpdir(), 'timer-end-music-'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    const stub = (name, body) => writeFileSync(join(dir, name), body);
    stub('music-controller.js', 'export default { playTrack() {}, switchPlaylist() {}, stopAfterCurrentTrack() {}, startDefault() {}, getState() { return {}; }, isLeader: false, context: null };');
    stub('closing-sequence.js', 'export const buildEndSequence = () => [{ text: "END" }]; export const replayEndingEntry = () => null;');
    stub('ending-audio.js', 'export const playEndingMusic = () => null; export const whenEndingAudible = () => ({ ready: Promise.resolve() });');
    stub('music-config.js', 'export const MUSIC_CONFIG = {};');
    stub('conclude-mission.js', `export const concludeWithRetry = () => Promise.resolve(globalThis.__result);
export const offlineEndingOptions = (o) => ({ ...o }); export const refusedEndingOptions = (o) => ({ ...o });
export const queueConcludeRetry = () => {};
export const withScoreLine = (c) => c; export const withCaseClosedLine = (c) => c; export const scoreStatusNote = () => undefined;`);
    writeFileSync(join(dir, 'scenario-music-events.js'), readFileSync(join(js, 'music/scenario-music-events.js'), 'utf8'));
    return import(pathToFileURL(join(dir, 'scenario-music-events.js')).href);
}

/** Run the credits entry through playEntry with the given conclude answer. */
async function credits(result) {
    const { initScenarioMusicEvents } = await musicEvents();
    globalThis.__result = result;
    initScenarioMusicEvents({ music: { events: [{ trigger: 'end_now', playlist: 'victory', credits: [{ text: 'END' }] }] } });
    window.eventDispatcher.emit('end_now', {});
    for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r));
}

let widgets = [];
function reset(config = {}) {
    for (const w of widgets) w.destroy();
    widgets = [];
    resetDom();
    for (const k of Object.keys(window)) if (!['ScenarioTimerDispatcher', 'ScenarioTimerUI', 'scenarioQuietLeftMs', 'endScenarioQuiet',
        'scenarioCardsHeldMs', 'scenarioTimersMissionOver', 'endScenarioTimersForMission', 'resumeScenarioTimersForMission'].includes(k)) delete window[k];
    Object.assign(window, {
        gameState: { globalVariables: {} },
        eventDispatcher: makeEmitter(),
        breakEscapeConfig: { gameId: 7, ...config },
        MinigameFramework: { isOpen: () => false, currentMinigame: null },
        stateSync: { sync: async () => {} },
        BondVisualiser: { open() {}, setAutoOpenSuppressed() {} },
        phoneRinger: { suspend() {}, close() {} },
        addEventListener() {}, removeEventListener() {},
        gameAlert() {}
    });
    D.endScenarioQuiet();
    D.endScenarioCardHold();
}

const T0 = 1_000_000;
const plain = (extra = {}) => ({ id: 'deadline', label: 'DEADLINE', delayMs: 1000, showCountdown: true, setGlobal: { deadline_hit: true }, ...extra });
const g = () => window.gameState.globalVariables;

function dispatcher(timers, saved = null, startTime = T0) {
    const d = new ScenarioTimerDispatcher({ timers }, { startTime, saved, ProgressBars: ProgressBarTimers });
    window.scenarioTimerDispatcher = d;
    return d;
}
function widget(timers) {
    const w = new ScenarioTimerUI(null, { timers });
    clearInterval(w.tickInterval);
    widgets.push(w);
    window.scenarioTimerUI = w;
    return w;
}
const shown = () => document.getElementById('scenario-timer-display')?.style.display;

function manager(aims = [{ aimId: 'finish', title: 'Finish', status: 'active', order: 0, missionConclusion: true,
    tasks: [{ taskId: 'final', title: 'final', type: 'custom', status: 'active' }] }]) {
    const m = new ObjectivesManager(window.eventDispatcher);
    m._retryDelaysMs = [];
    m.initialize(aims);
    window.objectivesManager = m;
    return m;
}

test('a mission that never completes: the timer fires at its delay, not before', () => {
    reset();
    const d = dispatcher([plain()]);
    d.update(T0 + 999);
    assert.equal(g().deadline_hit, undefined);
    assert.equal(d.isCounting(), true);
    d.update(T0 + 1000);
    assert.equal(g().deadline_hit, true);
});

test('task route: after handleMissionConcluded the timer never fires, stops counting and leaves the HUD', () => {
    reset();
    const d = dispatcher([plain({ delayMs: 600000 }), plain({ id: 'later', delayMs: 2000, setGlobal: { later_hit: true } })]);
    const w = widget(d.timers);
    w.startTime = Date.now();
    d.startTime = Date.now();
    w._tick();
    assert.equal(shown(), 'block', 'the clock shows while the mission runs');
    const m = manager();
    m.handleMissionConcluded(m.aimIndex.finish);
    d.update(Date.now() + 700000);
    assert.equal(g().deadline_hit, undefined);
    assert.equal(g().later_hit, undefined);
    assert.equal(d.isCounting(), false, 'no fast countdown saves');
    w._tick();
    assert.equal(shown(), 'none');
    assert.deepEqual(w.runningClockLines(), []);
    assert.equal(w.hasToastHoldingClock(), false);
});

test('a story timer due just before the conclusion still fires in the moments before it', () => {
    reset();
    const d = dispatcher([plain(), plain({ id: 'later', delayMs: 3000, setGlobal: { later_hit: true } })]);
    d.update(T0 + 1000);
    assert.equal(g().deadline_hit, true, 'fired on the frame it was due');
    const m = manager();
    m.handleMissionConcluded(m.aimIndex.finish);
    d.update(T0 + 5000);
    assert.equal(g().later_hit, undefined, 'the one due after the conclusion does not');
    const saved = d.exportState(T0 + 5000);
    assert.deepEqual(saved.fired, ['deadline'], 'fired history is kept for the save');
    assert.deepEqual(saved.started, {});
});

test('credits route: a concluded answer through playEntry stops the timers', async () => {
    reset();
    const d = dispatcher([plain()]);
    await credits({ concluded: true, missing: [], offline: false });
    d.update(T0 + 5000);
    assert.equal(g().deadline_hit, undefined);
    assert.equal(d.isCounting(), false);
});

test('credits route: an offline concluded answer stops the timers too', async () => {
    reset();
    const d = dispatcher([plain()]);
    await credits({ concluded: true, missing: [], offline: true });
    d.update(T0 + 5000);
    assert.equal(g().deadline_hit, undefined);
});

test('a refused conclusion does not stop the timers', async () => {
    reset();
    const d = dispatcher([plain()]);
    await credits({ concluded: false, missing: ['task:x'], offline: false });
    d.update(T0 + 1000);
    assert.equal(g().deadline_hit, true);
});

test('__ending_committed alone (a debrief starting) does not stop the timers', () => {
    reset();
    const d = dispatcher([plain()]);
    g().__ending_committed = true;
    d.update(T0 + 1000);
    assert.equal(g().deadline_hit, true);
});

test('a load of a finished game: nothing fires, nothing counts, nothing on the HUD from the first tick', () => {
    reset({ missionConcludedAt: '2026-12-20T10:00:00Z' });
    const timers = [plain({ delayMs: 600000 }), plain({ id: 'race', startOnGlobal: 'race_on', delayMs: 5000, setGlobal: { race_lost: true } }), plain({ id: 'old', setGlobal: { old_hit: true } })];
    g().race_on = true;
    const d = dispatcher(timers, { elapsedMs: 4000, fired: ['old'], cancelled: [], started: { race: 4000 } }, Date.now() - 4000);
    const w = widget(timers);
    w._tick();
    assert.equal(shown(), 'none');
    assert.equal(d.isCounting(), false);
    d.update(Date.now() + 700000);
    assert.equal(g().race_lost, undefined);
    assert.equal(g().deadline_hit, undefined);
    const saved = d.exportState();
    assert.deepEqual(saved.fired, ['old'], 'fired history kept');
    assert.deepEqual(saved.started, {}, 'no run time sent');
});

test('a startOnGlobal set after the end starts nothing', () => {
    reset();
    const d = dispatcher([plain({ startOnGlobal: 'go', delayMs: 100 })]);
    const m = manager();
    m.handleMissionConcluded(m.aimIndex.finish);
    g().go = true;
    window.eventDispatcher.emit('global_variable_changed:go', { value: true });
    assert.equal(d.getTimerStartTime(d.timers[0]), null);
    d.update(T0 + 10000);
    assert.equal(g().deadline_hit, undefined);
});

test('a progress bar stops: off the HUD, no fill, never fires', () => {
    reset();
    const bar = { id: 'upload', label: 'SENDING', startOnGlobal: 'armed', delayMs: 2000, progressBar: { npc: 'boss' }, setGlobal: { upload_done: true } };
    g().armed = true;
    const d = dispatcher([bar]);
    d.update(T0); d.update(T0 + 500);
    assert.equal(d.progressBarsView().length, 1);
    const m = manager();
    m.handleMissionConcluded(m.aimIndex.finish);
    assert.deepEqual(d.progressBarsView(), []);
    for (let t = 600; t <= 5000; t += 100) d.update(T0 + t);
    d.advanceProgressBars(10000);
    assert.equal(g().upload_done, undefined);
    assert.equal(d.isCounting(), false);
});

test('a quiet moment open at the end is let go', () => {
    reset();
    let cleared = 0;
    window.clearExpectedPanel = () => { cleared++; };
    const d = dispatcher([plain({ quietMs: 8000 })]);
    d.update(T0 + 1000);
    assert.ok(D.scenarioQuietLeftMs() > 0);
    const m = manager();
    m.handleMissionConcluded(m.aimIndex.finish);
    d.update(T0 + 1100);
    assert.equal(D.scenarioQuietLeftMs(), 0);
    assert.ok(cleared > 0);
});

test('a holdToasts clock that vanishes at the end is not a failed clock', () => {
    reset();
    const ends = [];
    const timers = [plain({ delayMs: 600000, holdToasts: true })];
    const d = dispatcher(timers, null, Date.now());
    const w = widget(timers);
    w._tick();
    window.objectivesManager = { onToastClockEnd: (o) => ends.push(o) };
    D.endScenarioTimersForMission();
    w._tick();
    assert.deepEqual(ends, [{ failed: false }]);
    D.resumeScenarioTimersForMission();
});

test('Cyber Aware: timers still fire after the server concludes it (task and credits routes)', async () => {
    reset({ missionTitleStyle: 'ca' });
    const d = dispatcher([plain(), plain({ id: 'later', delayMs: 2000, setGlobal: { later_hit: true } })]);
    const m = manager();
    m.handleMissionConcluded(m.aimIndex.finish);
    d.update(T0 + 1000);
    assert.equal(g().deadline_hit, true);
    await credits({ concluded: true, missing: [], offline: false });
    d.update(T0 + 2000);
    assert.equal(g().later_hit, true);
    D.resumeScenarioTimersForMission();
});

test('Cyber Aware on reload of a concluded game: timers run and show as today', () => {
    reset({ missionTitleStyle: 'ca', missionConcludedAt: '2026-12-20T10:00:00Z' });
    const timers = [plain({ delayMs: 600000 }), plain({ id: 'soon', delayMs: 1000, showCountdown: false, setGlobal: { soon_hit: true } })];
    const d = dispatcher(timers, null, Date.now());
    const w = widget(timers);
    w._tick();
    assert.equal(shown(), 'block');
    assert.equal(d.isCounting(), true);
    d.update(Date.now() + 1000);
    assert.equal(g().soon_hit, true);
});

test('a restarted run (objectives reset, or a fresh page with no missionConcludedAt) counts again', () => {
    reset();
    const d = dispatcher([plain()]);
    const m = manager();
    m.handleMissionConcluded(m.aimIndex.finish);
    d.update(T0 + 1000);
    assert.equal(g().deadline_hit, undefined);
    m.reset();
    d.update(T0 + 1000);
    assert.equal(g().deadline_hit, true, 'in-page reset');
    reset({ missionConcludedAt: null });
    const d2 = dispatcher([plain()]);
    d2.update(T0 + 1000);
    assert.equal(g().deadline_hit, true, 'restarted game page');
});

// Coordinator follow-up: live evidence of a deadline that ran out after the credits, set its global and skipped a task
const loud = (extra = {}) => plain({ delayMs: 1000, actions: [{ type: 'skip_task', taskId: 'x' }, { type: 'complete_task', taskId: 'y' }], ...extra });
function recordEmits() {
    const log = [];
    const emit = window.eventDispatcher.emit.bind(window.eventDispatcher);
    window.eventDispatcher.emit = (ev, p) => { log.push(ev); emit(ev, p); };
    return log;
}

test('after conclusion a timer does nothing at all: no setGlobal, no actions, no events', () => {
    reset();
    globalThis.__actions = [];
    const d = dispatcher([loud(), loud({ id: 'race', startOnGlobal: 'go', setGlobal: { race_lost: true } })]);
    g().go = true;
    window.eventDispatcher.emit('global_variable_changed:go', { value: true });
    const m = manager();
    m.handleMissionConcluded(m.aimIndex.finish);
    const emits = recordEmits();
    for (let t = 0; t <= 60000; t += 250) d.update(T0 + t);
    assert.deepEqual(globalThis.__actions, []);
    assert.equal(g().deadline_hit, undefined);
    assert.equal(g().race_lost, undefined);
    assert.deepEqual(emits, []);
});

test('a load of a finished game: an overdue timer and a saved running one do nothing, from the first frame', () => {
    reset({ missionConcludedAt: '2026-12-20T10:00:00Z' });
    globalThis.__actions = [];
    g().go = true;
    const emits = recordEmits();
    const timers = [loud({ delayMs: 600000 }), loud({ id: 'overdue', delayMs: 1000, setGlobal: { overdue_hit: true } }),
        loud({ id: 'race', startOnGlobal: 'go', delayMs: 5000, setGlobal: { race_lost: true } })];
    const now = Date.now();
    const d = dispatcher(timers, { elapsedMs: 90000, fired: [], cancelled: [], started: { race: 4900 } }, now - 90000);
    const w = widget(timers);
    w._tick();
    assert.equal(shown(), 'none', 'no clock on the first tick');
    assert.equal(d.isCounting(), false);
    assert.deepEqual(d.exportState(now).started, {}, 'nothing reported as running');
    for (let t = 0; t <= 700000; t += 5000) { d.update(now + t); w._tick(); }
    assert.equal(shown(), 'none');
    assert.deepEqual(globalThis.__actions, []);
    assert.equal(g().overdue_hit, undefined);
    assert.equal(g().race_lost, undefined);
    assert.equal(g().deadline_hit, undefined);
    assert.deepEqual(emits, []);
});

test('a restarted run (fresh page, no missionConcludedAt, no saved timers) starts its timers afresh', () => {
    reset({ missionConcludedAt: null });
    globalThis.__actions = [];
    const d = dispatcher([loud()]);
    d.update(T0 + 999);
    assert.deepEqual(globalThis.__actions, []);
    d.update(T0 + 1000);
    assert.equal(g().deadline_hit, true);
    assert.deepEqual(globalThis.__actions, ['skip_task', 'complete_task']);
});

test('a missed ending (the page before a reload concluded it): the timers stop at once, while a scene is still open', async () => {
    for (const ca of [false, true]) {
        reset(ca ? { missionTitleStyle: 'ca' } : undefined);
        const d = dispatcher([plain()]);
        const m = manager();
        let open = true;
        m._sceneOpen = () => open;
        const shownEnding = m._showMissedEnding(m.aimIndex.finish, '2026-12-20T10:00:00Z');
        d.update(T0 + 5000);
        const hit = g().deadline_hit;
        const concluded = window.breakEscapeConfig?.missionConcludedAt ?? null;
        m._conclusionHandled = true;   // end the wait without drawing a screen, before any check can throw
        open = false;
        await shownEnding;
        assert.equal(hit, ca ? true : undefined, ca ? 'Cyber Aware timers carry on' : 'nothing fires during the wait');
        assert.equal(concluded, null, 'the ending itself still waits for the scene');
        D.resumeScenarioTimersForMission();
    }
});

test('a missed ending through recheckMissedConclusion: the server says concluded while a scene is open; a timer due in the wait does not fire, and the ending still plays', async () => {
    reset();
    const d = dispatcher([plain()]);
    const m = manager([{ aimId: 'finish', title: 'Finish', status: 'active', order: 0, missionConclusion: true,
        tasks: [{ taskId: 'final', title: 'final', type: 'custom', status: 'completed' }] }]);
    const posted = [];
    m.serverCompleteTaskWithRetry = async (taskId) => {
        posted.push(taskId);
        return { success: true, missionConcluded: true, missionConcludedAt: '2026-12-20T10:00:00Z' };
    };
    let open = true;
    m._sceneOpen = () => open;
    const endings = [];
    const real = m.handleMissionConcluded.bind(m);
    m.handleMissionConcluded = (aim, opts) => { endings.push({ aimId: aim?.aimId, replay: opts?.replay === true }); return real(aim, opts); };
    globalThis.__actions = [];
    const rechecked = m.recheckMissedConclusion();
    try {
        for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r));
        assert.deepEqual(posted, ['final'], 'the concluding task was asked about once');
        d.update(T0 + 5000);   // the timer is due while the ending waits for the scene
        assert.equal(g().deadline_hit, undefined, 'nothing fires during the wait');
        assert.deepEqual(globalThis.__actions, []);
        assert.equal(window.breakEscapeConfig.missionConcludedAt, undefined, 'the ending waits for the scene');
        assert.deepEqual(endings, []);
    } finally {
        open = false;   // the scene closes, so the wait ends even when a check above failed
        await rechecked;
    }
    assert.deepEqual(endings, [{ aimId: 'finish', replay: true }], 'the ending plays once the scene closes');
    assert.equal(window.breakEscapeConfig.missionConcludedAt, '2026-12-20T10:00:00Z');
    d.update(T0 + 10000);
    assert.equal(g().deadline_hit, undefined, 'and the timer stays stopped after it');
    D.resumeScenarioTimersForMission();
});
