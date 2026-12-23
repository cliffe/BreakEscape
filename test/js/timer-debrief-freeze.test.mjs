// Scenario timers at the final debrief, end to end on the clocks: the real ScenarioTimerDispatcher, the HUD clock
// (ScenarioTimerUI), systems/ending-check.js, ObjectivesManager, NPCManager event mappings (person-chat, opened
// through a stand-in MinigameFramework) and the credits route (music/scenario-music-events.js with its music and
// conclude modules stubbed). The server's "is there a marked ending?" answer is set only through
// helpers/ending-answer.mjs, on a bootstrap-shaped scenario (rooms without npcs, test/fixtures/files).
// The debrief character's chat (D3) is driven through the calls the person-chat minigame makes into ending-check
// (noteChatOpened, noteChatChoice, noteChatChoicesShown, noteChatClosed); timer-debrief-freeze-chat.test.mjs proves
// the minigame makes them.
// Run with: node test/js/timer-debrief-freeze.test.mjs   (BE_JS_DIR=<copy of public/break_escape/js> for a mutant)
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { setEndingAnswer, NO_CONFIG } from './helpers/ending-answer.mjs';

if (!process.env.RT_DEBUG) for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = process.env.BE_JS_DIR || join(root, 'public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

const { _resetEndingCheck } = await imp('systems/ending-check.js');
const { ScenarioTimerDispatcher, scenarioTimersFrozen, scenarioTimersStopped } = await imp('ui/scenario-timer-dispatcher.js');
const { ProgressBarTimers } = await imp('ui/progress-bar-timers.js');
const { ScenarioTimerUI } = await imp('ui/scenario-timer.js');
const { ObjectivesManager } = await imp('systems/objectives-manager.js');
const { default: NPCManager } = await imp('systems/npc-manager.js');
NPCManager.SCRIPTED_CALL_START_MS = 20;
NPCManager.SCRIPTED_CALL_RETRY_MS = 20;

const FIXTURE = JSON.parse(readFileSync(join(root, 'test/fixtures/files/debrief_freeze_bootstrap.json'), 'utf8'));
const ANSWERS = [['true', true], ['false', false], ['null', null], ['the wrong type', 'false'], ['no config at all', NO_CONFIG]];
const DEBRIEF = '__debrief_begun';
const T0 = 1_800_000_000_000;
const MIN = 60_000;

// scenario-music-events.js, real, with its music and conclude modules stubbed; a fresh copy each time
async function musicEvents() {
    const dir = mkdtempSync(join(tmpdir(), 'debrief-freeze-music-'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    const stub = (name, body) => writeFileSync(join(dir, name), body);
    stub('music-controller.js', 'export default { playTrack() {}, switchPlaylist() {}, stopAfterCurrentTrack() {}, startDefault() {}, getState() { return {}; }, isLeader: false, context: null };');
    stub('closing-sequence.js', 'export const buildEndSequence = () => [{ text: "END" }]; export const replayEndingEntry = () => null;');
    stub('ending-audio.js', 'export const playEndingMusic = () => null; export const whenEndingAudible = () => ({ ready: Promise.resolve() });');
    stub('music-config.js', 'export const MUSIC_CONFIG = {};');
    stub('conclude-mission.js', `export const concludeWithRetry = () => globalThis.__result;
export const offlineEndingOptions = (o) => ({ ...o }); export const refusedEndingOptions = (o) => ({ ...o });
export const queueConcludeRetry = () => {};
export const withScoreLine = (c) => c; export const withCaseClosedLine = (c) => c; export const scoreStatusNote = () => undefined;`);
    writeFileSync(join(dir, 'scenario-music-events.js'), readFileSync(join(js, 'music/scenario-music-events.js'), 'utf8'));
    return import(pathToFileURL(join(dir, 'scenario-music-events.js')).href);
}

/** The credits entry runs; `result` is the conclude answer (a promise that never settles: still waiting). */
async function credits(result = new Promise(() => {})) {
    const { initScenarioMusicEvents } = await musicEvents();
    globalThis.__result = result;
    initScenarioMusicEvents({ music: { events: [{ trigger: 'end_now', playlist: 'victory', credits: [{ text: 'END' }] }] } });
    window.eventDispatcher.emit('end_now', {});
    await flush();
}

const makeEmitter = () => {
    const subs = new Map();
    const log = [];
    return {
        log,
        on(ev, fn) { if (!subs.has(ev)) subs.set(ev, new Set()); subs.get(ev).add(fn); return () => subs.get(ev)?.delete(fn); },
        off(ev, fn) { subs.get(ev)?.delete(fn); },
        once(ev, fn) { const w = (p) => { this.off(ev, w); fn(p); }; this.on(ev, w); },
        emit(ev, payload) { log.push(ev); for (const fn of [...(subs.get(ev) || [])]) fn(payload); }
    };
};

const flush = async () => { for (let i = 0; i < 20; i++) { await Promise.resolve(); await new Promise((r) => setImmediate(r)); } };

const countdown = (extra = {}) => ({ id: 'deadline', label: 'DEADLINE', delayMs: MIN, showCountdown: true, setGlobal: { deadline_hit: true }, ...extra });
const g = () => window.gameState.globalVariables;

/** Every value the saved marker took, so a save that came and went is still seen. */
function watchSaved() {
    const writes = [];
    const raw = window.gameState.globalVariables;
    window.gameState.globalVariables = new Proxy(raw, {
        set: (t, k, v) => { if (k === DEBRIEF) writes.push(v); t[k] = v; return true; },
        deleteProperty: (t, k) => { if (k === DEBRIEF) writes.push('<cleared>'); delete t[k]; return true; }
    });
    return writes;
}

function concludingAims({ side = false, debriefActive = true } = {}) {
    const aims = [{ aimId: 'wrap_up', title: 'Wrap up', status: debriefActive ? 'active' : 'locked', order: 1, missionConclusion: true,
        tasks: [{ taskId: 'report_in', title: 'Report in', type: 'npc_conversation', targetNPC: 'lead', status: debriefActive ? 'active' : 'locked' }] }];
    if (side) aims.unshift({ aimId: 'side', title: 'Side work', status: 'active', order: 0,
        tasks: [{ taskId: 'side_a', title: 'Side A', type: 'custom', status: 'active' }, { taskId: 'side_b', title: 'Side B', type: 'custom', status: 'active' }] });
    return aims;
}

let page = null;

function teardown() {
    if (!page) return;
    try { page.d.destroy(); } catch { /* gone */ }
    try { page.w.destroy(); } catch { /* gone */ }
    for (const m of [page.nm]) { if (m) { m._scriptedCallQueue.length = 0; clearTimeout(m._scriptedCallTimer); } }
    page = null;
}

function framework() {
    const fw = {
        opened: [],
        currentMinigame: null,
        isOpen: (type) => (type ? fw.currentMinigame?._sceneType === type : !!fw.currentMinigame),
        startMinigame(type, _c, params) { fw.opened.push({ type, params }); fw.currentMinigame = { _sceneType: type, params }; return fw.currentMinigame; },
        endMinigame() { fw.currentMinigame = null; }
    };
    return fw;
}

/** The dispatcher and HUD clock as a page load builds them. `saved` and `clockElapsed`: a reload. */
function clocks(timers, { saved = null, clockElapsed = null } = {}) {
    const now = Date.now();
    const clockStart = clockElapsed === null ? now : now - clockElapsed;
    const opts = { startTime: clockStart, ProgressBars: ProgressBarTimers };
    if (saved) Object.assign(opts, { saved, clockSavedElapsedMs: clockElapsed });
    const d = new ScenarioTimerDispatcher({ timers }, opts);
    window.scenarioTimerDispatcher = d;
    const w = new ScenarioTimerUI(null, { timers });
    clearInterval(w.tickInterval);
    w.startTime = clockStart;
    window.scenarioTimerUI = w;
    return { d, w, clockStart };
}

/** A fresh game page on a made-up mission. */
function open({ answer = false, ca = false, timers = [countdown()], aims = concludingAims(), globals = {}, config = {} } = {}) {
    teardown();
    window.gameState = { globalVariables: {} };
    _resetEndingCheck();
    window.gameState.globalVariables = { ...globals };
    window.breakEscapeConfig = { gameId: 7, ...(ca ? { missionTitleStyle: 'ca' } : {}), ...config };
    setEndingAnswer(window, answer);
    window.gameScenario = { ...structuredClone(FIXTURE.bootstrap), globalVariables: {}, timers };
    window.eventDispatcher = makeEmitter();
    window.__scenarioTimersMissionEnded = false;
    window.__scenarioTimersStopSince = null;
    delete window.__concludingSentAt;
    const fw = framework();
    Object.assign(window, {
        MinigameFramework: fw,
        stateSync: { sync: async () => {}, requestSoon() {} },
        BondVisualiser: { open() {}, setAutoOpenSuppressed() {} },
        phoneRinger: { suspend() {}, close() {} },
        gameAlert() {}, playUISound() {}, showNotification() {},
        playerInCombat: () => false, isVmContextActive: () => false
    });
    const om = new ObjectivesManager(window.eventDispatcher);
    om._retryDelaysMs = [];
    om.initialize(structuredClone(aims));
    window.objectivesManager = om;
    const nm = new NPCManager(window.eventDispatcher, null);
    nm.npcs.set('lead', { id: 'lead', displayName: 'Lead', npcType: 'person', currentKnot: 'start' });
    window.npcManager = nm;
    const writes = watchSaved();
    page = { timers, fw, om, nm, writes, ...clocks(timers) };
    return page;
}

/** Let `ms` pass, a frame every `step` ms, as the game loop does. */
function pass(ms, step = 250) {
    for (let t = 0; t < ms; t += step) {
        mock.timers.tick(Math.min(step, ms - t));
        page.d.update(Date.now());
        page.w._tick();
    }
}

const shown = () => document.getElementById('scenario-timer-display')?.style.display === 'block';
const clockText = () => document.getElementById('scenario-timer-display')?.textContent || '';
const leftMs = (id = 'deadline') => {
    const t = page.d.timers.find((x) => x.id === id);
    const start = page.d.getTimerStartTime(t);
    return start === null ? null : t.delayMs - (Date.now() - start);
};

/** The countdown fires on its own frame: not a frame before `dueIn`, then on it. */
function firesIn(dueIn, flag = 'deadline_hit') {
    pass(dueIn - 250);
    assert.equal(g()[flag], undefined, `${flag} not before it is due`);
    pass(250);
    assert.equal(g()[flag], true, `${flag} on time`);
}

/** Reload: the save the page last sent, a new page with the globals it had and the clock's elapsed time. */
function reload() {
    const now = Date.now();
    const saved = page.d.exportState(now);
    const clockElapsed = now - page.clockStart;
    const globals = { ...window.gameState.globalVariables };
    const keep = page;
    try { keep.d.destroy(); keep.w.destroy(); } catch { /* gone */ }
    window.gameState = { globalVariables: {} };
    _resetEndingCheck();
    window.gameState.globalVariables = globals;
    window.__scenarioTimersMissionEnded = false;
    window.__scenarioTimersStopSince = null;
    window.eventDispatcher = makeEmitter();
    const fw = framework();
    window.MinigameFramework = fw;
    const nm = new NPCManager(window.eventDispatcher, null);
    nm.npcs.set('lead', { id: 'lead', displayName: 'Lead', npcType: 'person', currentKnot: 'start' });
    window.npcManager = nm;
    const writes = watchSaved();
    page = { ...keep, fw, nm, writes, ...clocks(keep.timers, { saved, clockElapsed }) };
    page.d.update(Date.now());   // the new page's first frame
    return saved;
}

/** An event mapping's person-chat opens through the real NPCManager. */
async function mapping(config) {
    page.nm._handleEventMapping('lead', 'debrief_call', { conversationMode: 'person-chat', knot: 'start', ...config }, {});
    for (let i = 0; i < 6; i++) { mock.timers.tick(25); await flush(); }
    assert.ok(page.fw.opened.some((o) => o.type === 'person-chat'), 'the mapping chat opened');
}
const forcedChat = () => mapping({ disableClose: true });
const markedEnding = () => mapping({ endingCheck: true });

// The debrief character's chat (D3), as the person-chat minigame reports it
const chat = {
    open: () => window.endingCheck.noteChatOpened('lead'),
    answer: () => window.endingCheck.noteChatChoice('lead'),
    moreChoices: () => window.endingCheck.noteChatChoicesShown('lead'),
    notYetExit: () => window.endingCheck.noteChatClosed('lead', { byExit: true }),
    closeX: () => window.endingCheck.noteChatClosed('lead')
};
/** "Give me a few minutes": the first answer, then the ink's own exit with the task still open. */
const giveMeAFewMinutes = () => { chat.answer(); chat.notYetExit(); };
/** Ready: the first answer, then the chat offers further choices. */
const ready = () => { chat.answer(); chat.moreChoices(); };

function onClock(name, fn) {
    test(name, async () => {
        mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: T0 });
        try { await fn(); } finally { teardown(); mock.timers.reset(); }
    });
}

/** Frozen, and stays so however far time moves on: no clock, nothing fires, no flag, task or event from a timer. */
function assertHeld(hours = 3) {
    const before = page.d.exportState(Date.now()).elapsedMs;
    const left = leftMs();
    const emitted = window.eventDispatcher.log.length;
    pass(hours * 60 * MIN, MIN);
    assert.equal(scenarioTimersStopped(), true, 'stopped');
    assert.equal(shown(), false, 'no clock on the HUD');
    assert.deepEqual(page.w.runningClockLines(), [], 'no clock line');
    assert.equal(page.d.isCounting(), false);
    assert.equal(page.d.exportState(Date.now()).elapsedMs, before, 'saved time does not move');
    assert.equal(g().deadline_hit, undefined, 'no flag');
    assert.equal(g().loud_hit, undefined, 'no flag');
    assert.equal(page.om.taskIndex.side_a?.status ?? 'active', 'active', 'no task from a timer');
    assert.deepEqual(window.eventDispatcher.log.slice(emitted).filter((e) => !e.startsWith('global_variable_changed:go')), [], 'no event from a timer');
    return left;
}

// ---------------------------------------------------------------- the server's answer, forced chat and D3 chat

for (const [label, answer] of ANSWERS) {
    onClock(`hasEndingMapping ${label}: countdown running, ending committed, forced chat opens`, async () => {
        open({ answer });
        pass(20_000);
        window.endingCheck.commit('test');
        await forcedChat();
        if (answer === false) {
            assert.equal(scenarioTimersFrozen(), true, 'D2 freezes');
            assert.match(String(g()[DEBRIEF]), /^forced-committed@\d+$/);
            assertHeld();
            return;
        }
        assert.equal(scenarioTimersFrozen(), false, 'unknown or true: timers run');
        assert.equal(shown(), true, 'the clock still shows');
        firesIn(40_000);
        assert.deepEqual(page.writes, [], 'nothing saved');
    });

    onClock(`hasEndingMapping ${label}: countdown running, the debrief character's chat opens and moves on`, async () => {
        open({ answer });
        pass(20_000);
        chat.open();
        ready();
        if (answer === false) {
            assert.equal(scenarioTimersFrozen(), true, 'D3 freezes');
            assert.match(String(g()[DEBRIEF]), /^debrief-chat@\d+$/);
            assertHeld();
            return;
        }
        assert.equal(scenarioTimersFrozen(), false);
        window.endingCheck.commit('test');
        firesIn(40_000);
        assert.deepEqual(page.writes, [], 'nothing saved');
    });

    onClock(`hasEndingMapping ${label}: a marked ending (D1) freezes`, async () => {
        open({ answer });
        pass(20_000);
        await markedEnding();
        assert.equal(scenarioTimersFrozen(), true);
        assert.match(String(g()[DEBRIEF]), /^mapping@\d+$/);
        assertHeld();
    });

    onClock(`hasEndingMapping ${label}: the credits freeze`, async () => {
        open({ answer });
        pass(20_000);
        await credits();
        assert.equal(scenarioTimersFrozen(), true);
        assertHeld();
    });

    onClock(`hasEndingMapping ${label}: the conclusion stops the clocks`, async () => {
        open({ answer });
        pass(20_000);
        page.om.handleMissionConcluded(page.om.aimIndex.wrap_up);
        assertHeld();
    });
}

// ---------------------------------------------------------------- while frozen

const loudTimers = () => [
    countdown(),
    countdown({ id: 'loud', delayMs: 2 * MIN, setGlobal: { loud_hit: true }, actions: [{ type: 'complete_task', taskId: 'side_a' }] }),
    countdown({ id: 'race', startOnGlobal: 'go', delayMs: 30_000, setGlobal: { loud_hit: true } })
];

for (const [label, begin] of [
    ['a marked ending', () => markedEnding()],
    ['a forced chat over a committed ending', async () => { window.endingCheck.commit('test'); await forcedChat(); }],
    ['a saved debrief chat', () => { chat.open(); ready(); }],
    ['the credits', () => credits()]
]) {
    onClock(`while frozen by ${label}: nothing shows, moves or fires however far time moves on, a startOnGlobal included`, async () => {
        open({ timers: loudTimers(), aims: concludingAims({ side: true }) });
        pass(10_000);
        assert.equal(shown(), true);
        await begin();
        g().go = true;
        window.eventDispatcher.emit('global_variable_changed:go', { value: true });
        assertHeld(5);
        assert.equal(page.d.getTimerStartTime(page.d.timers[2]), null, 'the startOnGlobal timer did not start');
    });
}

// ---------------------------------------------------------------- "Give me a few minutes"

for (const [route, opening] of [['the player opens the chat', async () => chat.open()], ['a forced chat opens', () => forcedChat()]]) {
    onClock(`"Give me a few minutes" when ${route}: the clocks carry on; tap again, ready, further choices freeze; reload stays frozen`, async () => {
        open();
        pass(20_000);
        await opening();
        assert.equal(scenarioTimersFrozen(), true, 'held while the chat asks');
        assert.equal(g()[DEBRIEF], undefined, 'nothing saved yet');
        pass(5 * MIN, 5000);
        giveMeAFewMinutes();
        page.fw.currentMinigame = null;
        assert.equal(scenarioTimersFrozen(), false, 'not the debrief');
        assert.equal(g()[DEBRIEF], undefined);
        pass(250);
        assert.ok(Math.abs(leftMs() - 40_000) <= 250, `the time it had (${leftMs()} ms left)`);
        assert.equal(shown(), true);
        assert.equal(g().deadline_hit, undefined, 'nothing fired at once');
        pass(10_000);
        chat.open();   // tap again
        assert.equal(scenarioTimersFrozen(), true);
        ready();
        assert.match(String(g()[DEBRIEF]), /^debrief-chat@\d+$/, 'saved once the chat moves on');
        const left = assertHeld(1);
        const saved = reload();
        assert.equal(MIN - saved.elapsedMs, left, 'the save keeps the time left when the second freeze began');
        assert.equal(scenarioTimersFrozen(), true, 'a reload stays frozen');
        pass(250);
        assert.equal(Math.round(leftMs() / 1000), Math.round(left / 1000), 'the time left is kept');
        assertHeld(1);
    });
}

// A save with no frame between the ink's exit and the save (pagehide straight after "not yet") settles the thaw
// itself: the frozen ten minutes are never saved as elapsed (F4). Both kinds: a plain timer is saved as elapsedMs,
// a startOnGlobal one as its own run time.
for (const kind of ['plain', 'startOnGlobal']) {
    onClock(`reload straight after "not yet": not frozen, nothing fires at once, the clock carries on (${kind} timer)`, async () => {
        const timers = kind === 'plain' ? [countdown()] : [countdown({ startOnGlobal: 'go' })];
        open({ timers });
        if (kind === 'startOnGlobal') {
            g().go = true;
            window.eventDispatcher.emit('global_variable_changed:go', { value: true });
        }
        pass(20_000);
        chat.open();
        pass(10 * MIN, 5000);
        giveMeAFewMinutes();
        const saved = reload();
        assert.equal(kind === 'plain' ? saved.elapsedMs : saved.started.deadline, 20_000, 'the save counts no frozen time');
        assert.equal(scenarioTimersFrozen(), false);
        pass(250);
        assert.equal(g().deadline_hit, undefined, 'nothing fires at once');
        assert.equal(leftMs(), 40_000 - 250, `${leftMs()} ms left`);
        firesIn(40_000 - 250);
    });
}

// A page that loads frozen: a save before its first frame counts none of the time since the page began
onClock('loaded frozen: a save before the first frame counts no time, and the saved time left is kept', async () => {
    open();
    pass(20_000);
    chat.open();
    ready();   // saved
    pass(MIN, 5000);
    const saved = page.d.exportState(Date.now());
    assert.equal(saved.elapsedMs, 20_000);
    teardown();
    const keepTimers = [countdown()];
    page = { timers: keepTimers, ...clocks(keepTimers, { saved, clockElapsed: 20_000 + MIN }) };
    mock.timers.tick(5000);   // no frame yet (the title screen, a slow load)
    assert.equal(scenarioTimersFrozen(), true);
    assert.equal(page.d.exportState(Date.now()).elapsedMs, 20_000, 'no time counted before the first frame');
});

onClock('reload on the ready question: not frozen, nothing fires at once, the clock carries on', async () => {
    open();
    pass(20_000);
    chat.open();
    pass(10 * MIN, 5000);   // the chat sits on its first question
    reload();
    assert.equal(scenarioTimersFrozen(), false, 'a chat held in memory only is not saved');
    assert.deepEqual(page.writes, []);
    pass(250);
    assert.equal(g().deadline_hit, undefined, 'nothing fires at once');
    firesIn(40_000 - 250);
});

// ---------------------------------------------------------------- around the debrief

onClock('a timer that ran out before the debrief still counts', async () => {
    open({ timers: [countdown({ delayMs: 10_000 }), countdown({ id: 'later', delayMs: 5 * MIN, setGlobal: { later_hit: true } })] });
    pass(10_000);
    assert.equal(g().deadline_hit, true);
    chat.open();
    ready();
    pass(30 * MIN, MIN);
    assert.equal(g().deadline_hit, true, 'its flag stays');
    assert.equal(g().later_hit, undefined);
    const saved = reload();
    assert.deepEqual(saved.fired, ['deadline'], 'saved as fired');
    assert.equal(page.d.isDone('deadline'), true, 'still fired after a reload');
});

onClock('a scenario timer that itself opens the debrief still fires', async () => {
    open({ timers: [countdown({ id: 'call', delayMs: 30_000, showCountdown: false, setGlobal: { call_debrief: true } }), countdown({ delayMs: 2 * MIN })] });
    let opening = null;
    window.eventDispatcher.on('global_variable_changed:call_debrief', () => { opening = markedEnding(); });
    firesIn(30_000, 'call_debrief');
    await opening;
    assert.equal(scenarioTimersFrozen(), true, 'the debrief it opened freezes the rest');
    assert.deepEqual(page.d.exportState(Date.now()).fired, ['call']);
    assertHeld();
});

onClock('a story timer still fires in the moments just before the conclusion', async () => {
    open({ timers: [countdown({ delayMs: 30_000 }), countdown({ id: 'later', delayMs: 31_000, setGlobal: { later_hit: true } })] });
    firesIn(30_000);
    page.om.handleMissionConcluded(page.om.aimIndex.wrap_up);
    pass(10 * MIN, 1000);
    assert.equal(g().later_hit, undefined, 'due after the conclusion: never');
    assert.deepEqual(page.d.exportState(Date.now()).fired, ['deadline']);
});

onClock('open tasks in another aim make no difference to the debrief chat', async () => {
    open({ aims: concludingAims({ side: true }) });
    pass(20_000);
    chat.open();
    assert.equal(scenarioTimersFrozen(), true);
    ready();
    assert.match(String(g()[DEBRIEF]), /^debrief-chat@/);
    assertHeld();
});

onClock('the debrief aim being active beforehand does not start the freeze', async () => {
    open({ aims: concludingAims({ side: true }) });
    assert.equal(page.om.aimIndex.wrap_up.status, 'active');
    assert.equal(scenarioTimersFrozen(), false);
    firesIn(MIN);
    assert.deepEqual(page.writes, []);
});

onClock('an endingCheck:false scene keeps its timers (ending committed, forced, no marked ending)', async () => {
    open();
    pass(20_000);
    window.endingCheck.commit('test');
    await mapping({ endingCheck: false, disableClose: true });
    assert.equal(scenarioTimersFrozen(), false);
    firesIn(40_000);
    assert.deepEqual(page.writes, []);
});

// ---------------------------------------------------------------- thaw, save, reload

for (const kind of ['plain', 'startOnGlobal']) {
    onClock(`thaw, save, reload: the frozen time is not counted (${kind} timer)`, async () => {
        const timers = kind === 'plain' ? [countdown()] : [countdown({ startOnGlobal: 'go' })];
        open({ timers });
        if (kind === 'startOnGlobal') {
            g().go = true;
            window.eventDispatcher.emit('global_variable_changed:go', { value: true });
        }
        pass(20_000);
        chat.open();
        ready();   // saved
        pass(20 * MIN, 5000);
        reload();   // frozen over a reload as well
        assert.equal(scenarioTimersFrozen(), true);
        pass(20 * MIN, 5000);
        chat.open();   // reopened: "not yet" thaws and clears the saved marker
        giveMeAFewMinutes();
        assert.equal(scenarioTimersFrozen(), false);
        assert.equal(g()[DEBRIEF], undefined);
        pass(10_000);
        // The dispatcher sees the thaw on its next frame, so up to one frame (250 ms here) of the 10 s may not
        // count: the clock may run long by a frame, never short
        const saved = reload();
        const ran = kind === 'plain' ? saved.elapsedMs : saved.started.deadline;
        assert.ok(ran >= 30_000 - 250 && ran <= 30_000, `saved run time ${ran} ms: 30 s, at most one frame less`);
        pass(250);
        assert.equal(g().deadline_hit, undefined, 'nothing fires at once');
        assert.ok(leftMs() >= 30_000 - 250 && leftMs() <= 30_000, `${leftMs()} ms left`);
        // True time left here is 29.75 s: not before it, and at most one frame after it
        firesIn(30_000);
    });
}

// ---------------------------------------------------------------- restart and old saves

onClock('Restart starts the timers afresh and clears the marker', async () => {
    open();
    pass(20_000);
    chat.open();
    ready();
    assert.ok(g()[DEBRIEF]);
    page.om.reset();
    assert.equal(g()[DEBRIEF], undefined, 'the marker is cleared');
    assert.equal(scenarioTimersFrozen(), false);
    // The restarted run's page: no saved timers
    const keep = page;
    keep.d.destroy(); keep.w.destroy();
    Object.assign(page, clocks(keep.timers));
    pass(250);
    assert.ok(Math.abs(leftMs() - MIN) <= 250, 'a full countdown');
    firesIn(MIN - 250);
});

onClock('an old save without the marker behaves as on main', async () => {
    open({ globals: { __ending_committed: 'test' } });
    teardownClocks();
    Object.assign(page, clocks(page.timers, { saved: { elapsedMs: 20_000, fired: [], cancelled: [], started: {} }, clockElapsed: 20_000 }));
    assert.equal(scenarioTimersFrozen(), false);
    pass(250);
    assert.equal(shown(), true);
    firesIn(40_000 - 250);
    assert.deepEqual(page.writes, []);
});
function teardownClocks() { page.d.destroy(); page.w.destroy(); }

// ---------------------------------------------------------------- Cyber Aware

onClock('Cyber Aware: never frozen, and its timers still fire after the server concludes the episode', async () => {
    open({ ca: true, timers: [countdown({ delayMs: 30_000 }), countdown({ id: 'later', delayMs: 2 * MIN, setGlobal: { later_hit: true } })] });
    pass(10_000);
    chat.open();
    ready();
    await markedEnding();
    window.endingCheck.commit('test');
    assert.equal(scenarioTimersFrozen(), false);
    assert.equal(g()[DEBRIEF], undefined);
    firesIn(20_000);
    page.om.handleMissionConcluded(page.om.aimIndex.wrap_up);
    await credits(Promise.resolve({ concluded: true, missing: [], offline: false }));
    assert.equal(scenarioTimersStopped(), false);
    firesIn(90_000, 'later_hit');
    assert.deepEqual(page.writes, []);
});
