// Messages across the debrief freeze: what belongs to the ending arrives, what was counting down from ordinary
// play waits. Drives the real NPCManager (event mappings, delayed mappings, timed texts and conversations, the
// scripted call queue), MailScheduler, the scenario timer gate and ending-check, on made-up fixtures (no real
// scenario). Only the minigame framework is faked.
// Run with: node test/js/timer-debrief-freeze-messages.test.mjs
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
const { ObjectivesManager } = await imp('systems/objectives-manager.js');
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
    for (const k of ['__debriefBegunAt', '__debriefOwnFrom', '__concludingSentAt']) delete window[k];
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
    const nm = new NPCManager(window.eventDispatcher, { showBark() {}, answersInView: () => false });
    nm.phoneTextGapMs = 0;
    nm.jamReleaseLeadMs = 0;
    nm.gameStartTime = saved ? Date.now() - saved.elapsed : Date.now();
    window.npcManager = nm;
    for (const n of npcs) nm.registerNPC(structuredClone(n));
    if (saved) nm.restoreTimedMessages(saved.texts);
    page = { fw, nm, mail, ink, npcs };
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

/** A mapping's sendEmail queues through a dynamic import that settles in real time, not on the fake clock: wait for it */
async function mailQueued(n = 1) {
    for (let i = 0; i < 5000 && (page.mail.state?.jobs || []).length < n; i++) await new Promise((r) => setImmediate(r));
    assert.ok((page.mail.state?.jobs || []).length >= n, 'the mail was queued');
}

const opened = (npcId) => page.fw.opened.filter((o) => o.npcId === npcId).length;
const texts = (npcId = 'hax') => (page.nm.conversationHistory.get(npcId) || []).map((r) => r.text);
const closeChat = () => { const id = page.fw.currentMinigame?.npcId; page.fw.endMinigame(); if (id) window.eventDispatcher.emit(`conversation_closed:${id}`, { npcId: id }); };
const frozen = () => D.scenarioTimersFrozen();
/** The freeze state, checked where the engine has one: an older engine copy (BE_JS_DIR) is judged on its messages alone */
const assertFrozen = (want, msg) => { if (typeof D.scenarioTimersFrozen === 'function') assert.equal(frozen(), want, msg); };

/** The debrief opens: its mapping event, then the chat a moment later. */
async function beginDebrief(ev = 'debrief_go', payload = {}) {
    window.eventDispatcher.emit(ev, payload);
    await pass(200);
    assert.equal(opened('closing_debrief'), 1, 'the debrief chat opened');
    assertFrozen(true, 'the debrief froze the clocks');
}
/** The server concludes the mission (the concluding request went out first). */
function conclude() {
    EC.noteConcludingSent?.();   // the request mark, where the engine still keeps one
    mock.timers.tick(5);
    D.endScenarioTimersForMission();
}

function onClock(name, fn) {
    test(name, async () => {
        mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: T0 });
        try { await fn(); } finally { teardown(); mock.timers.reset(); }
    });
}

// a. A delayed mapping armed during the debrief opens its scene, before and after the conclusion

const OUTRO = (pattern, delayMs) => ({
    id: 'outro', displayName: 'Outro', npcType: 'person',
    eventMappings: [{ eventPattern: pattern, conversationMode: 'person-chat', targetKnot: 'start', delayMs }]
});

onClock('a. a delayed mapping armed during the debrief opens its scene before the conclusion', async () => {
    open({ npcs: [DEBRIEF_NPC(), OUTRO('outro_go', 3 * SEC)] });
    await beginDebrief();
    window.eventDispatcher.emit('outro_go', {});
    closeChat();
    await pass(4 * SEC);
    assert.equal(opened('outro'), 1, 'the outro opened on its delay');
});

onClock('a. a delayed mapping armed during the debrief opens its scene after the conclusion', async () => {
    open({ npcs: [DEBRIEF_NPC(), OUTRO('outro_go', 3 * SEC)] });
    await beginDebrief();
    window.eventDispatcher.emit('outro_go', {});
    await pass(SEC);
    conclude();
    assert.equal(D.scenarioTimersMissionOver(), true, 'the mission is over');
    closeChat();
    await pass(3 * SEC);
    assert.equal(opened('outro'), 1, 'the outro armed in the debrief opened after the conclusion');
});

onClock('a. a delayed mapping armed after the conclusion opens its scene', async () => {
    open({ npcs: [DEBRIEF_NPC(), OUTRO('outro_go', 2 * SEC)] });
    await beginDebrief();
    conclude();
    closeChat();
    window.eventDispatcher.emit('outro_go', {});
    await pass(3 * SEC);
    assert.equal(opened('outro'), 1, 'the outro opened');
});

// b. A phone ending in several steps, across the freeze, the credits and the conclusion; a scene chain

const HAX_ENDING = () => ({
    id: 'hax', displayName: 'Agent HaX', npcType: 'phone', phoneId: 'p',
    eventMappings: [
        { eventPattern: 'end_call', conversationMode: 'phone-chat', targetKnot: 'call' },
        { eventPattern: 'end_reply', sendTimedMessage: { message: 'Good work. Reply when you can.', delay: 2 * SEC } },
        { eventPattern: 'end_epilogue', sendTimedMessage: { message: 'Epilogue: the network is clean.', delay: 3 * SEC } }
    ]
});

onClock('b. a phone ending in several steps completes across the freeze, the credits and the conclusion', async () => {
    open({ npcs: [DEBRIEF_NPC(), HAX_ENDING()] });
    await beginDebrief();
    closeChat();
    window.eventDispatcher.emit('end_call', {});
    await pass(500);
    assert.equal(opened('hax'), 1, 'the ending call opened during the freeze');
    closeChat();
    window.eventDispatcher.emit('end_reply', {});
    EC.beginDebrief?.('credits');
    await pass(3 * SEC);
    assert.deepEqual(texts(), ['Good work. Reply when you can.'], 'the reply arrived through the credits');
    conclude();
    window.eventDispatcher.emit('end_epilogue', {});
    await pass(4 * SEC);
    assert.deepEqual(texts(), ['Good work. Reply when you can.', 'Epilogue: the network is clean.'], 'the epilogue arrived after the conclusion');
});

onClock('b. a scene chain: one ending scene opens the next', async () => {
    const second = { id: 'second', displayName: 'Second', npcType: 'person',
        eventMappings: [{ eventPattern: 'conversation_closed:outro', conversationMode: 'person-chat', targetKnot: 'start', delayMs: SEC }] };
    open({ npcs: [DEBRIEF_NPC(), OUTRO('conversation_closed:closing_debrief', SEC), second] });
    await beginDebrief();
    closeChat();
    await pass(2 * SEC);
    assert.equal(opened('outro'), 1, 'the first ending scene opened');
    conclude();
    closeChat();
    await pass(2 * SEC);
    assert.equal(opened('second'), 1, 'the next scene opened after the conclusion');
});

// c. Messages set off by the very mapping that opens the debrief arrive in the same page

const HAX = (extra = {}) => ({ id: 'hax', displayName: 'Agent HaX', npcType: 'phone', phoneId: 'p', eventMappings: [], ...extra });

onClock('c. a text, a mail and a timed call set off by the debrief mapping arrive during the freeze', async () => {
    open({ npcs: [DEBRIEF_NPC(), HAX({
        eventMappings: [{ eventPattern: 'debrief_go', sendTimedMessage: { message: 'Debrief text.', delay: 2 * SEC }, sendEmail: { knot: 'thanks', delaySeconds: 3 } }],
        timedConversation: { targetKnot: 'call', delay: 4 * SEC, waitForEvent: 'debrief_go' }
    })] });
    window.eventDispatcher.emit('debrief_go', {});
    await mailQueued();
    await pass(200);
    assertFrozen(true, 'the debrief froze the clocks');
    await pass(5 * SEC);
    assert.deepEqual(texts(), ['Debrief text.'], 'the text arrived');
    assert.equal(page.ink.length, 1, 'the mail arrived');
    closeChat();
    await pass(2 * SEC);
    assertFrozen(true, 'still frozen');
    assert.equal(opened('hax'), 1, 'the timed call opened');
});

for (const gapMs of [1, 50]) {
    onClock(`c. an urgent delayed text whose own mapping sets the global that opens the debrief arrives (${gapMs} ms later)`, async () => {
        open({ npcs: [DEBRIEF_NPC({ eventPattern: 'global_variable_changed:debrief_open' }), HAX({
            eventMappings: [{ eventPattern: 'final_report', sendTimedMessage: { message: 'Urgent: report now.', delay: SEC, urgent: true }, setGlobal: { debrief_open: true } }]
        })] });
        // Wall time passes inside the handler, between scheduling the text and writing the global
        const schedule = page.nm.scheduleTimedMessage.bind(page.nm);
        page.nm.scheduleTimedMessage = (opts) => { const r = schedule(opts); mock.timers.tick(gapMs); return r; };
        window.eventDispatcher.emit('final_report', {});
        await pass(200);
        assert.equal(opened('closing_debrief'), 1, 'the debrief opened from the global');
        assertFrozen(true);
        await pass(3 * SEC);
        assert.deepEqual(texts(), ['Urgent: report now.'], 'the urgent text arrived in the debrief');
        conclude();
        await pass(2 * SEC);
        assert.deepEqual(texts(), ['Urgent: report now.'], 'and once only');
    });
}

// d. Messages armed well before the debrief by ordinary play wait during the freeze, and set nothing

onClock('d. a text and a mail armed before the debrief do not arrive during the freeze and set nothing', async () => {
    open({ npcs: [DEBRIEF_NPC(), HAX({
        eventMappings: [{ eventPattern: 'ordinary', sendTimedMessage: { message: 'Ordinary text.', delay: 10 * SEC }, sendEmail: { knot: 'ordinary_mail', delaySeconds: 10 } }]
    })] });
    window.eventDispatcher.emit('ordinary', {});
    await mailQueued();
    await pass(2 * SEC);
    const before = Object.keys(g()).filter((k) => !k.startsWith('__')).sort();
    await beginDebrief();
    await pass(20 * SEC);
    assert.deepEqual(texts(), [], 'the ordinary text waits');
    assert.equal(page.ink.length, 0, `the ordinary mail waits (sent ${page.ink}, armed ${JSON.stringify([...page.mail._armedAt].map(([k, v]) => [k, v - T0]))}, own from ${EC.debriefOwnFrom?.() - T0}, stopped ${D.scenarioTimersStoppedSince?.() - T0})`);
    assert.deepEqual(Object.keys(g()).filter((k) => !k.startsWith('__')).sort(), before, 'no global was set');
});

onClock('d. a held text is not released when its holdWhileGlobal clears during the stop', async () => {
    open({ globals: { busy: true }, npcs: [DEBRIEF_NPC(), HAX({
        eventMappings: [{ eventPattern: 'ordinary', holdWhileGlobal: 'busy', sendTimedMessage: { message: 'Held text.', delay: SEC } }]
    })] });
    g().busy = false;
    window.eventDispatcher.emit('ordinary', {});   // the mapping runs, its text is armed
    g().busy = true;
    await pass(3 * SEC);
    assert.deepEqual(texts(), [], 'held while busy');
    await beginDebrief();
    closeChat();   // an open scripted scene holds every global release (as on main): this text must wait for the stop alone
    g().busy = false;
    window.eventDispatcher.emit('global_variable_changed:busy', { name: 'busy', value: false });
    await pass(10 * SEC);
    assert.deepEqual(texts(), [], 'not released during the stop');
});

// e. Delayed mappings and ones held by holdWhileGlobal behave as on main at every stage: one set off before the
// debrief runs during it and after the conclusion

const SIDE = (mapping) => ({ id: 'side', displayName: 'Side', npcType: 'person', eventMappings: [mapping] });

for (const after of [false, true]) {
    const when = after ? 'after the conclusion' : 'during the debrief';
    onClock(`e. a delayed mapping set off before the debrief runs ${when}`, async () => {
        open({ npcs: [DEBRIEF_NPC(), SIDE({ eventPattern: 'ordinary', delayMs: 6 * SEC, fireDuringMinigame: true, setGlobal: { delayed_ran: true } })] });
        window.eventDispatcher.emit('ordinary', {});
        await pass(SEC);
        await beginDebrief();
        if (after) conclude();
        await pass(6 * SEC);
        assert.equal(g().delayed_ran, true, `it ran ${when}`);
    });

    onClock(`e. a mapping held by holdWhileGlobal before the debrief runs ${when}`, async () => {
        open({ globals: { busy: true }, npcs: [DEBRIEF_NPC(), SIDE({ eventPattern: 'ordinary', holdWhileGlobal: 'busy', setGlobal: { held_ran: true } })] });
        window.eventDispatcher.emit('ordinary', {});
        await pass(SEC);
        assert.equal(g().held_ran, undefined, 'held while busy');
        await beginDebrief();
        if (after) conclude();
        closeChat();   // a held mapping waits while a scripted scene is open, as on main; the freeze stays
        assertFrozen(true);
        g().busy = false;
        window.eventDispatcher.emit('global_variable_changed:busy', { name: 'busy', value: false });
        await pass(3 * SEC);
        assert.equal(g().held_ran, true, `it ran ${when}`);
    });
}

onClock('e. an ending scene on a delay, set off before the concluding request and waiting at the conclusion, opens', async () => {
    open({ npcs: [DEBRIEF_NPC(), OUTRO('ending_scene', 5 * SEC)] });
    await beginDebrief();
    window.eventDispatcher.emit('ending_scene', {});
    await pass(SEC);
    closeChat();
    conclude();
    await pass(6 * SEC);
    assert.equal(opened('outro'), 1, 'the ending scene opened after the conclusion');
});

// f. After a reload in the debrief

/** Save the page, then load it again: the globals (with the saved debrief marker), timed texts and mail. */
async function reload() {
    const saved = {
        elapsed: Date.now() - page.nm.gameStartTime,
        texts: JSON.parse(JSON.stringify(page.nm.exportTimedMessages())),
        mail: JSON.parse(JSON.stringify(page.mail.exportMailState()))
    };
    const globals = { ...g() };
    open({ npcs: page.npcs, globals, saved });
    await flush();
    return saved;
}

onClock('f. after a reload in the debrief, a resume mapping opens its scene', async () => {
    open({ npcs: [DEBRIEF_NPC(), OUTRO('debrief_resume', 0)] });
    await beginDebrief();
    await pass(2 * SEC);
    assert.ok(g().__debrief_begun, 'the debrief is saved');
    await reload();
    window.eventDispatcher.emit('debrief_resume', {});
    await pass(SEC);
    assert.equal(opened('outro'), 1, 'the resume scene opened');
});

onClock('f. after a reload in the debrief, a debrief text with a saved time and debrief mails (job_ and plain_ ids) arrive', async () => {
    open({ npcs: [DEBRIEF_NPC(), HAX({ eventMappings: [
        { eventPattern: 'debrief_text', sendTimedMessage: { message: 'Debrief follow-up.', delay: 10 * SEC } },
        { eventPattern: 'debrief_mail', sendEmail: { knot: 'debrief_mail', delaySeconds: 10 } }
    ] })] });
    await beginDebrief();
    await pass(SEC);
    window.eventDispatcher.emit('debrief_text', {});
    window.eventDispatcher.emit('debrief_mail', {});
    await mailQueued(1);
    page.mail.scheduleTextJob({ targetId: 'hax', accountId: 'me', msgId: 'm1', text: 'Debrief reply.', delayMs: 10 * SEC });
    const ids = page.mail.state.jobs.map((j) => j.jobId);
    assert.ok(ids.some((id) => id.startsWith('plain_')) && ids.some((id) => id.startsWith('job_')), `both id kinds queued: ${ids}`);
    await pass(3 * SEC);
    assert.deepEqual(texts(), [], 'not yet due');
    await reload();
    await pass(5 * SEC);
    assert.deepEqual(texts(), [], 'still not due: the saved time runs on');
    assert.equal(page.ink.length, 0, 'mail not yet due');
    await pass(4 * SEC);
    assert.deepEqual(texts(), ['Debrief follow-up.'], 'the debrief text arrived on its saved time');
    assert.equal(page.ink.length, 1, 'the plain_ mail arrived');
    assert.equal(page.mail.state.jobs.filter((j) => j.kind === 'text').length, 0, 'the job_ mail arrived');
});

// g. An endingCheck:false capture scene: its timers and messages all run, and the lost ending follows

onClock('g. an endingCheck:false capture scene runs its timer and text, then the lost ending follows', async () => {
    const captor = { id: 'captor', displayName: 'Captor', npcType: 'person', eventMappings: [{ eventPattern: 'captured',
        conversationMode: 'person-chat', targetKnot: 'start', disableClose: true, endingCheck: false, setGlobal: { capture_open: true } }] };
    open({ npcs: [captor, DEBRIEF_NPC({ eventPattern: 'global_variable_changed:capture_lost' }),
        HAX({ eventMappings: [{ eventPattern: 'captured', sendTimedMessage: { message: 'Where are you?', delay: 2 * SEC } }] })] });
    page.d = new D.ScenarioTimerDispatcher({ timers: [{ id: 'capture_clock', delayMs: 5 * SEC, startOnGlobal: 'capture_open', setGlobal: { capture_lost: true } }] },
        { startTime: Date.now(), ProgressBars: ProgressBarTimers });
    window.scenarioTimerDispatcher = page.d;
    window.eventDispatcher.emit('captured', {});
    await pass(500);
    assert.equal(opened('captor'), 1, 'the capture scene opened');
    assertFrozen(false, 'no freeze');
    await pass(3 * SEC);
    assert.deepEqual(texts(), ['Where are you?'], 'its text arrived');
    assert.equal(g().capture_lost, undefined, 'the timer is still running');
    await pass(3 * SEC);
    assert.equal(g().capture_lost, true, 'the capture timer ran out');
    closeChat();
    await pass(SEC);
    assert.equal(opened('closing_debrief'), 1, 'the lost ending followed');
    assertFrozen(true, 'and froze the clocks');
});

// h. Cyber Aware: messages after the server concludes still arrive

onClock('h. Cyber Aware: a text and a mail armed before the end still arrive after the server concludes', async () => {
    open({ ca: true, npcs: [HAX({ eventMappings: [{ eventPattern: 'ordinary', sendTimedMessage: { message: 'CA text.', delay: 5 * SEC }, sendEmail: { knot: 'ca_mail', delaySeconds: 5 } }] })] });
    window.eventDispatcher.emit('ordinary', {});
    await mailQueued();
    await pass(SEC);
    conclude();
    assert.notEqual(D.scenarioTimersMissionOver(), true, 'a Cyber Aware episode keeps its timers');
    await pass(5 * SEC);
    assert.deepEqual(texts(), ['CA text.']);
    assert.equal(page.ink.length, 1);
});

// i. After a "not yet" thaw, ordinary messages that were waiting arrive on their own time, not all at once

onClock('i. after a "not yet" thaw, waiting texts arrive on their own time, one by one', async () => {
    const lead = { id: 'lead', displayName: 'Lead', npcType: 'person' };
    open({ npcs: [lead, HAX({ eventMappings: [
        { eventPattern: 'first', sendTimedMessage: { message: 'First.', delay: 12 * SEC } },
        { eventPattern: 'second', sendTimedMessage: { message: 'Second.', delay: 22 * SEC } }
    ] })] });
    const task = { taskId: 'report_in', aimId: 'wrap_up', type: 'npc_conversation', targetNPC: 'lead', status: 'active' };
    const aim = { aimId: 'wrap_up', missionConclusion: true, status: 'active', tasks: [task] };
    const om = Object.create(ObjectivesManager.prototype);
    Object.assign(om, { aims: [aim], aimIndex: { wrap_up: aim }, taskIndex: { report_in: task } });
    window.objectivesManager = om;
    window.eventDispatcher.emit('first', {});
    window.eventDispatcher.emit('second', {});
    page.mail.scheduleTextJob({ targetId: 'hax', accountId: 'me', msgId: 'm1', text: 'Mail.', delayMs: 15 * SEC });
    const mailWaiting = () => page.mail.state.jobs.filter((j) => j.kind === 'text').length;
    await pass(2 * SEC);
    assert.equal(EC.noteChatOpened('lead'), true, 'the player opened the final debrief');
    assertFrozen(true, 'the debrief chat froze the clocks');
    await pass(30 * SEC);
    assert.deepEqual(texts(), [], 'nothing during the freeze');
    assert.equal(mailWaiting(), 1, 'the mail waits in the freeze');
    EC.noteChatClosed('lead', { byExit: true });   // "not yet"
    assertFrozen(false, 'thawed');
    await pass(9 * SEC);
    assert.deepEqual(texts(), [], 'nothing at once on the thaw');
    await pass(2 * SEC);
    assert.deepEqual(texts(), ['First.'], 'the first on its own time');
    assert.equal(mailWaiting(), 1, 'the mail not yet');
    await pass(8 * SEC);
    assert.deepEqual(texts(), ['First.'], 'the second not yet');
    await pass(2 * SEC);
    assert.deepEqual(texts(), ['First.', 'Second.'], 'the second on its own time');
    assert.equal(mailWaiting(), 0, 'the mail arrived in between');
});
