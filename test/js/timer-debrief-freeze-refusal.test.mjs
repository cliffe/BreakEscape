// The server's "no" to the ending and the debrief freeze (systems/ending-check.js noteEndingRefused). A refusal of
// the concluding task, or the server's "not yet" to it, ends a freeze the debrief chat began (D3, D3b, held or
// saved as 'debrief-chat'): the marker is cleared and the frozen stretch is taken off, so no clock jumps and
// nothing fires at once. A side task's refusal thaws nothing. D1 (a marked ending), D2 (a forced chat over a
// committed ending) and the credits hold the freeze against the concluding task's refusal too, and nothing thaws
// once the server has concluded. A lost request keeps the freeze; its later answer settles it. Drives the real
// ObjectivesManager completion path, ending-check and ScenarioTimerDispatcher;
// only the server answers are made up.
// Run with: node test/js/timer-debrief-freeze-refusal.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { setEndingAnswer } from './helpers/ending-answer.mjs';

if (!process.env.RT_DEBUG) for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
// BE_JS_DIR lets a mutated copy of the engine be tested without touching this tree
const js = process.env.BE_JS_DIR || join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

const EC = await imp('systems/ending-check.js');
const D = await imp('ui/scenario-timer-dispatcher.js');
const { ObjectivesManager } = await imp('systems/objectives-manager.js');
window.endScenarioTimersForMission = D.endScenarioTimersForMission;
window.resumeScenarioTimersForMission = D.resumeScenarioTimersForMission;

const DEBRIEF = '__debrief_begun';
const g = () => window.gameState.globalVariables;
const saved = () => g()[DEBRIEF];
const frozen = () => D.scenarioTimersFrozen();

const makeEmitter = () => {
    const subs = new Map();
    return {
        on(ev, fn) { if (!subs.has(ev)) subs.set(ev, new Set()); subs.get(ev).add(fn); return () => this.off(ev, fn); },
        off(ev, fn) { subs.get(ev)?.delete(fn); },
        emit(ev, payload) { for (const fn of [...(subs.get(ev) || [])]) fn(payload); }
    };
};

const AIMS = [
    { aimId: 'wrap_up', title: 'Wrap up', status: 'active', order: 1, missionConclusion: true,
      tasks: [{ taskId: 'report_in', title: 'Report in', type: 'npc_conversation', targetNPC: 'lead', status: 'active' }] },
    { aimId: 'side', title: 'Side', status: 'active', order: 0,
      tasks: [{ taskId: 'side_task', title: 'Side task', type: 'custom', status: 'active' }] }
];

/** A fresh page on a made-up mission (answer false: D2, D3 and D3b may run), with one counting scenario timer. */
function mission({ answer = false } = {}) {
    EC._resetEndingCheck();
    window.breakEscapeConfig = { gameId: 7, endingCheck: false };   // no ending warning: these tests are about the freeze
    setEndingAnswer(window, answer);
    window.gameState = { globalVariables: {} };
    window.gameScenario = { globalVariables: {}, rooms: { office: { type: 'room_office', connections: {} } } };
    window.eventDispatcher = makeEmitter();
    window.__scenarioTimersMissionEnded = false;
    window.__scenarioTimersStopSince = null;
    window.gameAlert = () => {};
    window.stateSync = { sync: async () => {}, requestSoon() {} };
    window.MinigameFramework = { isOpen: () => false, currentMinigame: null };
    const m = new ObjectivesManager(window.eventDispatcher);
    m._retryDelaysMs = [];
    m.initialize(AIMS);
    m.safeSyncOnce = async () => {};
    m.drainRetryQueue = async () => {};
    window.objectivesManager = m;
    const t0 = Date.now();
    const d = new D.ScenarioTimerDispatcher({ timers: [{ id: 'deadline', delayMs: 10000, setGlobal: { deadline_hit: true } }] },
        { startTime: t0 });
    window.scenarioTimerDispatcher = d;
    return { m, d, t0 };
}

/** The server's answers to the completion POSTs, in order (the last repeats). */
function answers(m, ...list) {
    const next = async () => (list.length > 1 ? list.shift() : list[0]);
    m.serverCompleteTaskWithRetry = next;
    m.serverCompleteTask = next;
}

const REFUSED = { success: false, error: 'Not yet' };
const NOT_YET = { success: false, retryable: true, reason: 'evidence', error: 'Not yet' };
const LOST = { success: false, transient: true, error: 'offline' };
const CONCLUDED = { success: true, missionConcluded: true };

// The freezes, each begun as the game begins it
const FREEZES = {
    'D3 held in memory': () => { assert.equal(EC.noteChatOpened('lead'), true); },
    'D3 saved': () => { g()[DEBRIEF] = `debrief-chat@${Date.now()}`; },
    'D3b saved': () => { assert.equal(EC.noteMappingChatOpened('lead', { disableClose: true }), true); EC.noteChatChoice('lead'); EC.noteChatChoicesShown('lead'); assert.match(String(saved()), /^debrief-chat@/); },
    D1: () => { assert.equal(EC.noteMappingChatOpened('lead', { endingCheck: true }), true); },
    D2: () => { window.endingCheck.commit('test'); assert.equal(EC.noteMappingChatOpened('lead', { disableClose: true }), true); assert.match(String(saved()), /^forced-committed@/); },
    credits: () => { window.endingCheck.commit('credits'); EC.beginDebrief('credits'); }
};
const CHAT_FREEZES = ['D3 held in memory', 'D3 saved', 'D3b saved'];
const HOLDING_FREEZES = ['D1', 'D2', 'credits'];

function onClock(name, fn) {
    test(name, async () => {
        mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 1_000_000 });
        try { await fn(); } finally { mock.timers.reset(); }
    });
}

const advance = (d, ms) => { mock.timers.tick(ms); d.update(Date.now()); };

/** 4 s counted, then the freeze, then a minute frozen. */
function frozenAt4s(d, how) {
    advance(d, 4000);
    FREEZES[how]();
    d.update(Date.now());   // the next frame sees it (a saved marker carries no in-page stamp)
    assert.equal(frozen(), true, `${how} freezes`);
    for (let i = 0; i < 6; i++) advance(d, 10000);
    assert.equal(g().deadline_hit, undefined, 'nothing fires while frozen');
}

/** After a thaw: nothing fires at once, and the 6 s that were left are still left. */
function carriesOnFrom4s(d) {
    d.update(Date.now());
    assert.equal(g().deadline_hit, undefined, 'nothing fires at once');
    advance(d, 5999);
    assert.equal(g().deadline_hit, undefined, 'no clock jump: the frozen minute is not counted');
    advance(d, 1);
    assert.equal(g().deadline_hit, true, 'fires when its time left runs out');
}

/** The timer stays frozen: a minute more and it has not fired. */
function staysFrozen(d) {
    for (let i = 0; i < 6; i++) advance(d, 10000);
    assert.equal(frozen(), true);
    assert.equal(g().deadline_hit, undefined);
}

for (const how of Object.keys(FREEZES)) {
    for (const [label, answer] of [['refused', REFUSED], ['not yet', NOT_YET]]) {
        onClock(`a side task ${label} during ${how}: nothing thaws`, async () => {
            const { m, d } = mission();
            frozenAt4s(d, how);
            const before = saved();
            answers(m, answer);
            await m.completeTask('side_task');
            assert.equal(m.taskIndex.side_task.status, 'active');
            assert.equal(saved(), before, 'the saved marker is as it was');
            staysFrozen(d);
        });
    }
}

for (const how of CHAT_FREEZES) {
    for (const [label, answer] of [['a refusal', REFUSED], ['the server\'s "not yet"', NOT_YET]]) {
        onClock(`${label} of the concluding task thaws ${how}: marker cleared, no jump, nothing at once`, async () => {
            const { m, d } = mission();
            frozenAt4s(d, how);
            answers(m, answer);
            await m.completeTask('report_in');
            assert.equal(m.taskIndex.report_in.status, 'active');
            assert.equal(frozen(), false, 'the mission is still being played');
            assert.equal(saved(), undefined, 'the saved marker is cleared');
            if (answer === REFUSED) assert.equal(EC.endingCommitted(), false, 'a refusal leaves nothing committed');
            carriesOnFrom4s(d);
        });
    }
}

for (const how of HOLDING_FREEZES) {
    for (const [label, answer] of [['a refusal', REFUSED], ['the server\'s "not yet"', NOT_YET]]) {
        onClock(`${label} of the concluding task leaves ${how} frozen`, async () => {
            const { m, d } = mission();
            frozenAt4s(d, how);
            const before = saved();
            answers(m, answer);
            await m.completeTask('report_in');
            assert.equal(m.taskIndex.report_in.status, 'active');
            assert.equal(saved(), before);
            staysFrozen(d);
        });
    }
}

for (const [label, conclude] of [
    ['a game loaded concluded (missionConcludedAt)', () => { window.breakEscapeConfig.missionConcludedAt = '2026-12-20T10:00:00Z'; }],
    ['the server concluding on this page', () => { window.objectivesManager.handleMissionConcluded(window.objectivesManager.aimIndex.wrap_up); }]
]) {
    for (const [rlabel, answer] of [['refusal', REFUSED], ['"not yet"', NOT_YET]]) {
        onClock(`after ${label}, a late ${rlabel} thaws nothing`, async () => {
            const { m, d } = mission();
            frozenAt4s(d, 'D3 saved');
            conclude();
            const before = saved();
            m.taskIndex.report_in.status = 'active';
            answers(m, answer);
            await m.completeTask('report_in');
            assert.ok(saved(), 'the marker stays');
            if (label.startsWith('a game')) assert.equal(saved(), before);
            assert.equal(D.scenarioTimersStopped(), true);
            for (let i = 0; i < 6; i++) advance(d, 10000);
            assert.equal(g().deadline_hit, undefined);
        });
    }
}

for (const how of CHAT_FREEZES) {
    onClock(`a lost concluding request keeps ${how}; the later refusal thaws it`, async () => {
        const { m, d } = mission();
        frozenAt4s(d, how);
        answers(m, LOST);
        await m.completeTask('report_in');
        assert.equal(frozen(), true, 'a lost request is not a refusal');
        assert.ok(m.retryQueue.has('report_in'), 'queued for a re-post');
        for (let i = 0; i < 3; i++) advance(d, 10000);
        answers(m, REFUSED);
        await m.completeTask('report_in');
        assert.equal(frozen(), false);
        assert.equal(saved(), undefined);
        carriesOnFrom4s(d);
    });

    onClock(`a lost concluding request keeps ${how}; the later conclusion stops the timers for good`, async () => {
        const { m, d } = mission();
        frozenAt4s(d, how);
        answers(m, LOST);
        await m.completeTask('report_in');
        assert.equal(frozen(), true);
        answers(m, CONCLUDED);
        await m.completeTask('report_in');
        assert.equal(D.scenarioTimersMissionOver(), true);
        assert.ok(saved(), 'the debrief marker stays');
        for (let i = 0; i < 6; i++) advance(d, 10000);
        assert.equal(g().deadline_hit, undefined);
    });
}

// F1: after a reload, a mail the saved debrief queued is its own whichever id maker named it: newPlainJobId
// ('plain_', a mapping's sendEmail and the send_email tag) or the scheduler's own ('job_')
const { MailScheduler } = await imp('systems/mail-scheduler.js');
const { newPlainJobId } = await imp('systems/mail-ink.js');

onClock('F1: a restored plain_ or job_ mail made after the saved debrief began is the debrief\'s own; one made before is not', async () => {
    mission();
    const before = newPlainJobId();
    mock.timers.tick(1000);
    g()[DEBRIEF] = `debrief-chat@${Date.now()}`;
    mock.timers.tick(1000);
    const plain = newPlainJobId();
    const job = `job_${Date.now().toString(36)}_1`;
    const s = new MailScheduler();
    s.restore({ jobs: [before, plain, job].map((jobId) => ({ jobId, kind: 'plain', remainingMs: 0 })) });
    assert.match(plain, /^plain_/);
    assert.equal(s._debriefOwn.has(plain), true, 'plain_ id made in the debrief');
    assert.equal(s._debriefOwn.has(job), true, 'job_ id made in the debrief');
    assert.equal(s._debriefOwn.has(before), false, 'made before the debrief began');
});
