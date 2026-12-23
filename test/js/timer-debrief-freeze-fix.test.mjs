// FIX agent's cases for the debrief freeze (P/FREEZE_FAULTS.md): an urgent text whose own mapping sets the global
// that opens the debrief arrives, whichever order the mapping writes the global and arms the text in, with wall
// time passing between the two (F2). Drives the real NPCManager, MailScheduler, the scenario timer gate and
// ending-check on made-up fixtures; only the minigame framework and the bark display are faked. The harness is
// copied from timer-debrief-freeze-messages.test.mjs.
// Run with: node test/js/timer-debrief-freeze-fix.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { setEndingAnswer } from './helpers/ending-answer.mjs';

if (!process.env.RT_DEBUG) for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
// BE_JS_DIR lets another copy of the engine be tested without touching this tree
const js = process.env.BE_JS_DIR || join(root, 'public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

const EC = await imp('systems/ending-check.js');
const { _resetEndingCheck } = EC;
const D = await imp('ui/scenario-timer-dispatcher.js');
const { default: NPCManager } = await imp('systems/npc-manager.js');
const { MailScheduler } = await imp('systems/mail-scheduler.js');
const { ProgressBarTimers } = await imp('ui/progress-bar-timers.js');
NPCManager.SCRIPTED_CALL_START_MS = 20;
NPCManager.SCRIPTED_CALL_RETRY_MS = 20;

const T0 = 1_000_000;
const SEC = 1000;
const g = () => window.gameState.globalVariables;

const makeEmitter = () => {
    const subs = new Map();
    return {
        on(ev, fn) { if (!subs.has(ev)) subs.set(ev, new Set()); subs.get(ev).add(fn); return () => subs.get(ev)?.delete(fn); },
        off(ev, fn) { subs.get(ev)?.delete(fn); },
        once(ev, fn) { const w = (p) => { this.off(ev, w); fn(p); }; this.on(ev, w); },
        // A little wall time passes between any two events, as in a real game
        emit(ev, payload) { mock.timers.tick(1); for (const fn of [...(subs.get(ev) || [])]) fn(payload); }
    };
};

const flush = async () => { for (let i = 0; i < 10; i++) { await Promise.resolve(); await new Promise((r) => setImmediate(r)); } };

function framework() {
    const fw = {
        opened: [],
        currentMinigame: null,
        isOpen: (type) => (type ? fw.currentMinigame?._sceneType === type : !!fw.currentMinigame),
        startMinigame(type, _c, params) {
            const mg = { _sceneType: type, sceneType: type, params, npcId: params?.npcId };
            fw.opened.push({ type, npcId: params?.npcId, at: Date.now() });
            fw.currentMinigame = mg;
            return mg;
        },
        endMinigame() { fw.currentMinigame = null; }
    };
    return fw;
}

const SCENARIO = () => ({
    holdTimedTexts: false,
    globalVariables: {},
    rooms: { office: { type: 'room_office', connections: {} } },
    social: { mailClient: { accounts: [{ id: 'me', address: 'me@x' }], contacts: [{ npc: 'hax', addresses: ['hax@x'] }] } }
});

/** The final debrief: a forced person-chat marked as the ending (D1). */
const DEBRIEF_NPC = (extra = {}) => ({
    id: 'closing_debrief', displayName: 'Lead', npcType: 'person',
    eventMappings: [{ eventPattern: 'debrief_go', conversationMode: 'person-chat', targetKnot: 'start', disableClose: true, endingCheck: true, ...extra }]
});

let page = null;

function teardown() {
    if (!page) return;
    const m = page.nm;
    try { m._scriptedCallQueue.length = 0; clearTimeout(m._scriptedCallTimer); } catch { /* gone */ }
    try { page.d?.destroy(); } catch { /* gone */ }
    page = null;
}

/** A fresh game page. `npcs`: registerNPC data; `saved`: a reload's export. */
function open({ npcs = [], ca = false, answer = false, globals = {}, saved = null } = {}) {
    teardown();
    _resetEndingCheck();
    window.gameState = { globalVariables: { ...globals } };
    window.breakEscapeConfig = { gameId: 7, ...(ca ? { missionTitleStyle: 'ca' } : {}) };
    setEndingAnswer(window, answer);
    window.gameScenario = SCENARIO();
    window.eventDispatcher = makeEmitter();
    window.__scenarioTimersMissionEnded = false;
    window.__scenarioTimersStopSince = null;
    for (const k of ['__debriefBegunAt', '__debriefOwnFrom']) delete window[k];
    const fw = framework();
    Object.assign(window, {
        MinigameFramework: fw,
        stateSync: { sync: async () => {}, requestSoon() {} },
        phoneRinger: { suspend() {}, close() {} },
        gameAlert() {}, playUISound() {}, showNotification() {},
        playerInCombat: () => false, isVmContextActive: () => false
    });
    const mail = new MailScheduler();
    const ink = [];
    mail.registerKind('ink', (job) => { ink.push(`${job.jobId}@${Date.now() - T0}`); return { from: job.npcId, body: job.knot }; });
    mail.registerKind('text', (job) => ({ from: job.npcId || 'hax', body: job.text || job.knot || 'text' }));
    mail.init({ scenario: window.gameScenario, saved: saved?.mail || null });
    window.mailScheduler = mail;
    const barks = [];
    const nm = new NPCManager(window.eventDispatcher, { showBark(opts) { barks.push(opts); }, answersInView: () => false });
    nm.phoneTextGapMs = 0;
    nm.jamReleaseLeadMs = 0;
    nm.gameStartTime = saved ? Date.now() - saved.elapsed : Date.now();
    window.npcManager = nm;
    for (const n of npcs) nm.registerNPC(structuredClone(n));
    if (saved) nm.restoreTimedMessages(saved.texts);
    page = { fw, nm, mail, ink, npcs, barks };
    return page;
}

/** Let `ms` pass in 100 ms steps; the timed-message check runs every second, as in the game. */
async function pass(ms) {
    for (let t = 0; t < ms; t += 100) {
        mock.timers.tick(Math.min(100, ms - t));
        page.d?.update(Date.now());
        if ((Date.now() - T0) % SEC < 100) page.nm._checkTimedMessages();
        await flush();
    }
    page.nm._checkTimedMessages();
    await flush();
}

const opened = (npcId) => page.fw.opened.filter((o) => o.npcId === npcId).length;
// The phone thread's lines, the bark's own line left out
const texts = (npcId = 'hax') => (page.nm.conversationHistory.get(npcId) || []).map((r) => r.text).filter((t) => t !== 'Report in now.');
const frozen = () => D.scenarioTimersFrozen();

function onClock(name, fn) {
    test(name, async () => {
        mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: T0 });
        try { await fn(); } finally { teardown(); mock.timers.reset(); }
    });
}

const HAX = (mapping) => ({ id: 'hax', displayName: 'Hax', npcType: 'phone', phoneId: 'player_phone', eventMappings: [mapping] });
const URGENT = { message: 'Urgent: report now.', delay: SEC, urgent: true };
const OPENS_ON_GLOBAL = () => DEBRIEF_NPC({ eventPattern: 'global_variable_changed:debrief_open' });

async function arrives() {
    await pass(200);
    assert.equal(opened('closing_debrief'), 1, 'the debrief opened from the global');
    assert.equal(frozen(), true, 'the debrief froze the clocks');
    await pass(3 * SEC);
    assert.deepEqual(texts(), [URGENT.message], 'the urgent text arrived in the debrief');
    window.endScenarioTimersForMission?.() ?? D.endScenarioTimersForMission();
    await pass(2 * SEC);
    assert.deepEqual(texts(), [URGENT.message], 'and once only');
}

for (const gapMs of [1, 50]) {
    onClock(`F2: setGlobal at fire, then the text armed ${gapMs} ms later: the urgent text arrives`, async () => {
        open({ npcs: [OPENS_ON_GLOBAL(), HAX({ eventPattern: 'final_report', sendTimedMessage: URGENT, setGlobal: { debrief_open: true } })] });
        const write = page.nm._applyMappingSetGlobal.bind(page.nm);
        const order = [];
        page.nm._applyMappingSetGlobal = (npcId, ...a) => { const r = write(npcId, ...a); if (npcId === 'hax') { order.push('global'); mock.timers.tick(gapMs); } return r; };
        const schedule = page.nm.scheduleTimedMessage.bind(page.nm);
        page.nm.scheduleTimedMessage = (opts) => { order.push('text'); return schedule(opts); };
        window.eventDispatcher.emit('final_report', {});
        assert.deepEqual(order, ['global', 'text'], 'the global is written first');
        await arrives();
    });

    onClock(`F2: applyOnShow, the text armed at fire and the global written when the bark shows ${gapMs} ms later: the urgent text arrives`, async () => {
        open({ npcs: [OPENS_ON_GLOBAL(), HAX({ eventPattern: 'final_report', bark: 'Report in now.', applyOnShow: true, sendTimedMessage: URGENT, setGlobal: { debrief_open: true } })] });
        const order = [];
        const schedule = page.nm.scheduleTimedMessage.bind(page.nm);
        page.nm.scheduleTimedMessage = (opts) => { order.push('text'); return schedule(opts); };
        window.eventDispatcher.emit('final_report', {});
        await flush();
        assert.equal(g().debrief_open, undefined, 'the global waits for the bark');
        assert.equal(page.barks.length, 1, 'the bark is up for display');
        mock.timers.tick(gapMs);
        page.barks[0].onShown();
        order.push('global');
        assert.equal(g().debrief_open, true);
        assert.deepEqual(order, ['text', 'global'], 'the text is armed first');
        await arrives();
    });
}

// F5: a save straight after a thaw, before the next 1 s tick, keeps the time a held text and mail had left (the
// frozen stretch is not counted), and the save itself delivers nothing. The freeze is the dispatcher's
// debriefBegun answer, switched on and off by hand, as P/f5_proof.mjs does it.
onClock('F5: a save after a thaw, before the next tick, keeps a held text\'s and a held mail\'s time left; the save sends nothing', async () => {
    open({ npcs: [HAX({ eventPattern: 'never', bark: 'x' })] });
    const real = window.endingCheck;
    let frozenNow = false;
    window.endingCheck = { ...real, debriefBegun: () => frozenNow, debriefOwnFrom: () => null, armedInSavedDebrief: () => false };
    try {
        const { nm, mail } = page;
        const armedAt = Date.now();
        nm.timedMessages.push({ id: 'npc:hax:1', npcId: 'hax', text: 'Held text.', triggerTime: 60_000, delivered: false, _armedAt: armedAt });
        mail.active = true;
        mail.state.jobs.push({ jobId: 'job_x', kind: 'text', npcId: 'hax', text: 'Held mail.' });
        mail._due.set('job_x', Date.now() + 60_000); mail._armedAt.set('job_x', armedAt);
        const left = () => ({ text: nm.exportTimedMessages().pending[0]?.remainingMs, mail: mail.exportJobs()[0]?.remainingMs });
        mock.timers.tick(20_000); nm._checkTimedMessages();
        assert.deepEqual(left(), { text: 40_000, mail: 40_000 });
        frozenNow = true; nm._checkTimedMessages();
        mock.timers.tick(10 * 60_000); nm._checkTimedMessages();
        assert.deepEqual(left(), { text: 40_000, mail: 40_000 }, 'frozen: the time left stands');
        frozenNow = false;   // the thaw, no tick yet
        assert.deepEqual(left(), { text: 40_000, mail: 40_000 }, 'a save straight after the thaw');
        assert.deepEqual(texts(), [], 'the save delivered no text');
        assert.equal(nm.timedMessages[0].delivered, false);
        assert.equal(mail.state.jobs.length, 1, 'the save sent no mail');
        assert.deepEqual(left(), { text: 40_000, mail: 40_000 }, 'a second save gives the same');
        nm._checkTimedMessages();
        assert.deepEqual(left(), { text: 40_000, mail: 40_000 }, 'the next tick does not move it again');
        mock.timers.tick(39_000); nm._checkTimedMessages();
        assert.deepEqual(texts(), [], 'nothing early');
    } finally { window.endingCheck = real; }
});

// R3 M1: the final debrief chat closed and opened again between two 1 s ticks. The dispatcher sees the thaw (it runs
// every frame), the text and mail checks don't: they see one start replaced by a later one. The first stop still
// does not count as time played.
onClock('R3 M1: a thaw and a new freeze between two ticks: a held text and mail keep the time they had', async () => {
    open({ npcs: [HAX({ eventPattern: 'never', bark: 'x' })] });
    const { nm, mail } = page;
    const armedAt = Date.now();
    nm.timedMessages.push({ id: 'npc:hax:1', npcId: 'hax', text: 'Held text.', triggerTime: 60_000, delivered: false, _armedAt: armedAt });
    mail.active = true;
    mail.state.jobs.push({ jobId: 'job_x', kind: 'text', npcId: 'hax', text: 'Held mail.' });
    mail._due.set('job_x', Date.now() + 60_000); mail._armedAt.set('job_x', armedAt);
    const near = (ms, why) => {
        for (const [k, left] of [['text', nm.exportTimedMessages().pending[0]?.remainingMs], ['mail', mail.exportJobs()[0]?.remainingMs]]) {
            assert.ok(Math.abs(left - ms) <= SEC, `${why}: ${k} has ${left} ms left, wanted about ${ms}`);
        }
    };
    mock.timers.tick(10_000); nm._checkTimedMessages();
    for (let round = 1; round <= 3; round++) {
        EC.beginDebrief('debrief-chat');
        assert.equal(frozen(), true);
        mock.timers.tick(180_000); nm._checkTimedMessages();
        near(50_000, `stop ${round}`);
        EC.endDebrief('not-yet');
        D.scenarioTimersStoppedSince(Date.now());   // a frame of the dispatcher, no tick of the others
        mock.timers.tick(200);
    }
    nm._checkTimedMessages();
    near(49_000, 'after the last thaw');
    assert.equal(nm.timedMessages[0].delivered, false);
    assert.equal(mail.state.jobs.length, 1);
    mock.timers.tick(52_000); nm._checkTimedMessages();
    assert.deepEqual(texts().includes('Held text.'), true, 'and the text comes once its time is played');
});
