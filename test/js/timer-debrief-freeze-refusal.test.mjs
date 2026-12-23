// The server's "no" to the ending and the debrief freeze (systems/ending-check.js noteEndingRefused). A refusal of
// the concluding task, or the server's "not yet" to it, ends a freeze the debrief chat began (D3, D3b, held or
// saved as 'debrief-chat'): the marker is cleared and the frozen stretch is taken off, so no clock jumps and
// nothing fires at once. A side task's refusal thaws nothing. D1 (a marked ending), D2 (a forced chat over a
// committed ending) and the credits hold the freeze against the concluding task's refusal too, and nothing thaws
// once the server has concluded. A lost request keeps the freeze; its later answer settles it. The concluding
// request's mark (noteConcludingSent) is set on the completeTask and skip routes and cleared when the request
// fails. Drives the real ObjectivesManager completion and skip paths, ending-check and ScenarioTimerDispatcher;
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
    const sentAt = [];
    const next = async () => { sentAt.push(EC.concludingSentAt()); return list.length > 1 ? list.shift() : list[0]; };
    m.serverCompleteTaskWithRetry = next;
    m.serverCompleteTask = next;
    return sentAt;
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

onClock('completeTask: the concluding request is marked while it is out; a lost, a "not yet" and a thrown request clear it', async () => {
    for (const fail of [LOST, NOT_YET, 'throw']) {
        const { m } = mission();
        let during = null;
        const post = async () => { during = EC.concludingSentAt(); if (fail === 'throw') throw new Error('boom'); return fail; };
        m.serverCompleteTaskWithRetry = post;
        m.serverCompleteTask = post;
        await m.completeTask('report_in');
        assert.equal(during, Date.now(), `${fail === 'throw' ? 'thrown' : fail.error}: marked when sent`);
        assert.equal(EC.concludingSentAt(), null, 'cleared once it failed');
    }
});

onClock('completeTask: a side task failing leaves the concluding mark alone; a conclusion keeps it', async () => {
    const { m } = mission();
    EC.noteConcludingSent(123);
    answers(m, LOST);
    await m.completeTask('side_task');
    assert.equal(EC.concludingSentAt(), 123, 'not the concluding request');
    answers(m, CONCLUDED);
    await m.completeTask('report_in');
    assert.ok(Number.isFinite(EC.concludingSentAt()), 'the conclusion keeps the mark');
});

/** The skip POST's answer: an object for the JSON body, or 'throw' for a network failure. */
function skipAnswers(result, status = 200) {
    const seen = [];
    window.fetch = globalThis.fetch = async (url) => {
        seen.push({ url, sent: EC.concludingSentAt() });
        if (result === 'throw') throw new Error('offline');
        return { ok: status < 400, status, json: async () => result };
    };
    return seen;
}

onClock('skip route: a concluding skip is marked while it is out and keeps the mark once concluded', async () => {
    const { m } = mission();
    const seen = skipAnswers({ success: true, missionConcluded: true });
    await m.skipTask('report_in');
    assert.equal(seen.length, 1);
    assert.match(seen[0].url, /tasks\/report_in\/skip$/);
    assert.equal(seen[0].sent, Date.now(), 'marked before the POST');
    assert.equal(D.scenarioTimersMissionOver(), true);
    assert.equal(EC.concludingSentAt(), seen[0].sent);
});

for (const [label, result, status] of [['a network failure', 'throw', 200], ['a refusal', { success: false, error: 'no' }, 422],
    ['a blocked conclusion (warning)', { success: true, warning: 'Work still owed' }, 200]]) {
    onClock(`skip route: ${label} clears the mark`, async () => {
        const { m } = mission();
        const seen = skipAnswers(result, status);
        await m.skipTask('report_in');
        assert.equal(seen[0].sent, Date.now());
        assert.equal(EC.concludingSentAt(), null);
    });
}

onClock('skip route: a side task\'s skip is not marked', async () => {
    const { m } = mission();
    const seen = skipAnswers({ success: true });
    await m.skipTask('side_task');
    assert.equal(seen[0].sent, null);
    assert.equal(EC.concludingSentAt(), null);
});
