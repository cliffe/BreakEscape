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

const { _resetEndingCheck } = await imp('systems/ending-check.js');
const D = await imp('ui/scenario-timer-dispatcher.js');
const { default: NPCManager } = await imp('systems/npc-manager.js');
const { MailScheduler } = await imp('systems/mail-scheduler.js');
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
    mail.registerKind('ink', (job) => { ink.push(job.jobId); return { from: job.npcId, body: job.knot }; });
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
        if ((Date.now() - T0) % SEC < 100) page.nm._checkTimedMessages();
        await flush();
    }
    page.nm._checkTimedMessages();
    await flush();
}

const opened = (npcId) => page.fw.opened.filter((o) => o.npcId === npcId).length;
const texts = (npcId = 'hax') => (page.nm.conversationHistory.get(npcId) || []).map((r) => r.text);
const closeChat = () => { const id = page.fw.currentMinigame?.npcId; page.fw.endMinigame(); if (id) window.eventDispatcher.emit(`conversation_closed:${id}`, { npcId: id }); };
const frozen = () => D.scenarioTimersFrozen();

/** The debrief opens: its mapping event, then the chat a moment later. */
async function beginDebrief(ev = 'debrief_go', payload = {}) {
    window.eventDispatcher.emit(ev, payload);
    await pass(200);
    assert.equal(opened('closing_debrief'), 1, 'the debrief chat opened');
    assert.equal(frozen(), true, 'the debrief froze the clocks');
}
/** The server concludes the mission (the concluding request went out first). */
function conclude() {
    window.endingCheck.noteConcludingSent();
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
