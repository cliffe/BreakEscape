// CA R5 E2b: one end surface in a Cyber Aware game world. Finish closes the kiosk and the
// "Episode complete" question opens at once (no "Episode finished" card), carrying the send-off; the
// question waits while a minigame (a conversation) is open; episode.endAfter adds a line for each
// closing beat still pending. A facilitated run and a reopen keep the card.
// The real runner in jsdom, with the harness of social-episode-reread.test.mjs.
// Run with: node --test test/js/ca-episode-end-surface.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'ca-episode-end-surface-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/episode-runner-minigame.js', 'minigames/pretext-prep/pretext-hint.js', 'minigames/episode-runner/episode-model.js', 'minigames/episode-runner/desk-mode.js',
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/episode-runner/step-strip.js', 'minigames/episode-runner/flip-view.js',
    'utils/global-condition.js', 'utils/parse-literal.js','minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/role-swap.js', 'systems/episode-starter.js', 'systems/ending-check.js',
    'systems/awareness-measure.js', 'systems/global-writer.js', 'systems/triage-starter.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js', 'systems/phish-rules.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'ui/influence-bar.js', 'systems/social-influence.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'ui/success-screen.js', 'utils/desktop-app.js', 'systems/bark-release-policy.js',
    'systems/npc-manager.js', 'systems/npc-los.js', 'systems/talk-busy.js', 'systems/timed-text-hold.js', 'minigames/phone-chat/phone-chat-speaker.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
console.debug = () => {};
const errors = [];
const allErrors = [];
console.error = (...a) => { const m = a.map(String).join(' '); errors.push(m); allErrors.push(m); };

// A dispatcher with on/off (the panel listens on kit_defend_done's change) that also records
// every emit, with whether a minigame was open at the time.
const events = [];
const listeners = new Map();
window.eventDispatcher = {
    on(name, fn) { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); },
    off(name, fn) { listeners.set(name, (listeners.get(name) || []).filter((f) => f !== fn)); },
    emit(name, data) {
        events.push({ name, data, open: !!window.MinigameFramework?.currentMinigame });
        for (const fn of [...(listeners.get(name) || [])]) fn(data);
    }
};
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};
window.gameAlert = () => {};

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { SocialOverlayScene } = await load('minigames/framework/social-overlay.js');
const { EpisodeRunnerMinigame, _resetDefendReemitsForTests } = await load('minigames/episode-runner/episode-runner-minigame.js');
const { _resetTriageStarterForTests, persistTriageResult, startInboxTriageMinigame, messageCaught } = await load('systems/triage-starter.js');
const { renderDebrief: realRenderDebrief } = await load('minigames/episode-runner/debrief-view.js');
const { buildTriageMessages } = await load('minigames/inbox-triage/triage-messages.js');
const { scoreTriage } = await load('minigames/inbox-triage/triage-scoring.js');
const { startEpisodeRunner, stepAwayHoldNow, STEP_AWAY_HOLD } = await load('systems/episode-starter.js');
const SS = await load('ui/success-screen.js');
const EC = await load('systems/ending-check.js');
const { releaseHeldBarks } = await load('systems/bark-release-policy.js');
const M = await load('minigames/episode-runner/episode-model.js');
const { default: NPCManager } = await load('systems/npc-manager.js');
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });

class StubOverlay extends SocialOverlayScene {
    init() { super.init(); this.mountCloseControl(this.gameContainer, 'Close'); }
}
FW.registerScene('episode-runner', EpisodeRunnerMinigame);
FW.registerScene('inbox-triage', StubOverlay);

// ── fixtures ─────────────────────────────────────────────────────────────────
const fullEpisode = (extra = {}) => ({
    id: 'e1_fixture', role: 'finance', variant: 'full', conclusionTaskId: 'finish_episode',
    brand: { name: 'Fixture Foods', logoText: 'FIXTURE', accent: '#2f6f5e' },
    stages: ['brief', 'osint', 'write', 'flip', 'defend', 'debrief'],
    attack: { target: 'supplier_contact', siteIds: ['site_a'], accountIds: ['analyst'], defaultAccount: 'analyst', maxMessages: 1 },
    defend: { setId: 'fixture_inbox', stage: null, reportAlwaysVisible: true },
    strings: { brief: 'Brief line' },
    stepAway: true,
    ...extra
});
const twinEpisode = () => ({ ...fullEpisode(), id: 'e1_fixture_defend', variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'], stepAway: undefined });
const checkEpisode = (extra = {}) => ({ id: 'pre_fixture', variant: 'full', stages: ['check'], conclusionTaskId: 'finish_check',
    defend: { setId: 'fixture_inbox', stage: 'pre' }, ...extra });
const defendSet = () => ({
    id: 'fixture_inbox', scoringProfile: 'awareness', outcome: { setGlobalPrefix: 'episode_e1_fixture_defend_', passPercent: 0 },
    messages: [{ id: 'm1', from: 'A', subject: 'x', body: 'y' }, { id: 'm2', from: 'B', subject: 'z', body: 'w' }]
});
const ATTACK_DONE = ['brief', 'osint', 'write', 'flip'];
const ANSWERS = [
    { id: 'm1', verdict: 'report', flags: ['sender'], score: 100, ms: 900, correct: true },
    { id: 'm2', verdict: 'keep', flags: [], score: 0, ms: 400, action: 'reply' }
];
const CLEANED = [
    { id: 'm1', verdict: 'report', flags: ['sender'], ms: 900 },
    { id: 'm2', verdict: 'keep', flags: [], ms: 400, action: 'reply' }
];

const calls = { debrief: [], measure: [] };
const deps = {
    renderStepStrip(container) {
        const node = document.createElement('nav');
        container.appendChild(node);
        return { update() {}, destroy() { node.remove(); } };
    },
    renderFlipView(container, opts) {
        const btn = document.createElement('button');
        btn.className = 'stub-continue';
        btn.addEventListener('click', () => opts.onContinue());
        container.appendChild(btn);
        return { destroy() {} };
    },
    renderDebrief(container, opts) {
        calls.debrief.push(opts);
        const btn = document.createElement('button');
        btn.className = 'stub-finish';
        btn.addEventListener('click', () => opts.onFinish());
        container.appendChild(btn);
        return { destroy() {} };
    },
    measure(result, ctx) { calls.measure.push({ result, ctx }); return { written: true }; },
    startTriage(lockable, options) {
        const params = { requiresKeyboardInput: true, disableClose: true, onComplete: options.onComplete };
        if (!FW.startMinigame('inbox-triage', null, params)) return null;
        return params;
    },
    now: () => 1234
};

function setup(episode, globals = {}) {
    while (FW.currentMinigame) FW.forceCloseMinigame();
    document.body.innerHTML = '';
    events.length = 0;
    listeners.clear();
    errors.length = 0;
    calls.debrief = []; calls.measure = [];
    window.gameState = { globalVariables: { [M.stateKey(episode.id)]: {}, se_awareness_records: {}, kit_defend_done: false, ...globals } };
    window.gameScenario = { social: { awarenessEpisode: episode, triageSets: [defendSet()] } };
    window.mailState = { mailboxes: { analyst: { messages: [] } }, threads: {}, metrics: {} };
}
const kiosk = (id) => ({ scenarioData: { name: 'Kiosk', minigameData: { episodeId: id } } });
const open = (episode, extra = {}) => startEpisodeRunner(kiosk(episode.id), { deps, ...extra });
const cur = () => FW.currentMinigame;
const scene = () => cur()?._sceneType ?? null;
const epState = () => cur().getTestState().episode;
const stored = (id) => window.gameState.globalVariables[M.stateKey(id)];
const q = (sel) => cur()?.container.querySelector(sel) ?? null;
const click = (sel) => { const n = q(sel); assert.ok(n, `no ${sel} in ${scene()}`); n.click(); };
const named = (name) => events.filter((e) => e.name === name);
const stateEvents = (id) => named(`global_variable_changed:${M.stateKey(id)}`);
const setReady = () => {
    window.gameState.globalVariables.kit_defend_done = true;
    window.eventDispatcher.emit('global_variable_changed:kit_defend_done', { name: 'kit_defend_done', value: true });
};

/** Stage the state at defend, open the kiosk and finish the triage with ANSWERS. */
function playDefend(ep, globals = {}, opts = {}) {
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ep.variant === 'defendOnly' ? ['brief'] : [...ATTACK_DONE] }, ...globals });
    open(ep, opts);
    click('.epr-launch');
    assert.ok(scene() === 'inbox-triage');
    cur().gameResult = { setId: 'fixture_inbox', percent: 50, reportRate: 0.5, verifyCount: 0, answers: ANSWERS.map((a) => ({ ...a })) };
    cur().complete(true);
}


const plain = (extra = {}) => fullEpisode({ stepAway: undefined, ...extra });
const finish = (ep, globals = {}, opts = {}) => { playDefend(ep, globals, opts); click('.stub-finish'); };

const overlay = () => document.getElementById(EC.ENDING_CHECK_ID);
const caOn = (on = true) => { window.breakEscapeConfig = on ? { missionTitleStyle: 'ca' } : {}; };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const fastDeps = { pollMs: 5 };

test.beforeEach(() => { EC._resetEndingCheck(); });

test('CA Finish: no finished card, the Episode complete question opens at once with the send-off', async () => {
    caOn();
    const ep = plain({ strings: { brief: 'b', sendOff: 'Well done. Take the habit with you.' } });
    playDefend(ep);
    EC.noteCaConcluded({});   // the server has concluded: the question says "Episode complete"
    window.endingCheck.confirmCaEnd = (d) => EC.confirmCaEpisodeEnd({ ...d, ...fastDeps });
    click('.stub-finish');
    await tick(20);
    assert.equal(scene(), null, 'the kiosk closed');
    assert.equal(document.querySelector('.epr-finished'), null, 'no Episode finished card was drawn');
    assert.ok(overlay(), 'the question is up');
    assert.equal(document.querySelector('#ending-check-title').textContent, 'Episode complete');
    assert.match(overlay().textContent, /Well done\. Take the habit with you\./);
    assert.match(overlay().textContent, /End the episode when you're ready/);
    assert.ok(stored(ep.id).done.includes('debrief'), 'the debrief is recorded as done');
    assert.equal(document.querySelectorAll(`#${EC.ENDING_CHECK_ID}`).length, 1, 'asked once');
});

test('CA Finish, not concluded yet: the question says "Debrief finished" and ends with what is still to do', async () => {
    caOn();
    const ep = plain({ strings: { brief: 'b', sendOff: 'Well done.' } });
    playDefend(ep);
    window.endingCheck.confirmCaEnd = (d) => EC.confirmCaEpisodeEnd({ ...d, ...fastDeps });
    click('.stub-finish');
    await tick(20);
    assert.equal(document.querySelector('#ending-check-title').textContent, 'Debrief finished');
    const paras = [...overlay().querySelectorAll('p')].map((n) => n.textContent);
    assert.equal(paras[paras.length - 1], 'The episode ends once the last task is done.');
});

test('CA Finish: the default send-off shows when the episode has none; "" drops it', async () => {
    caOn();
    playDefend(plain());
    window.endingCheck.confirmCaEnd = (d) => EC.confirmCaEpisodeEnd({ ...d, ...fastDeps });
    click('.stub-finish');
    await tick(20);
    assert.match(overlay().textContent, /Thanks for working through this one/);
    EC._resetEndingCheck();
    playDefend(plain({ strings: { brief: 'b', sendOff: '' } }));
    click('.stub-finish');
    await tick(20);
    assert.doesNotMatch(overlay().textContent, /Thanks for working through/);
});

test('a non-CA game still draws the finished card and asks nothing', () => {
    caOn(false);
    playDefend(plain());
    click('.stub-finish');
    assert.ok(q('.epr-finished'), 'non-CA world: card as before');
    assert.equal(overlay(), null);
});

test('a CA reopen of a finished episode still draws the finished card', () => {
    caOn();
    const ep = plain();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip', 'defend', 'debrief'] } });
    open(ep);
    assert.ok(q('.epr-finished'));
    // closing it asks the question (a finished debrief); settle that so it does not leak into the next test
    while (FW.currentMinigame) FW.forceCloseMinigame();
    EC._resetEndingCheck();
});

test('the question waits while a minigame is open and asks once it has closed', async () => {
    caOn();
    EC._resetEndingCheck();
    window.gameState = { globalVariables: {} };
    window.gameScenario = { social: { awarenessEpisode: { id: 'ca_t', stages: ['brief', 'defend', 'debrief'] } } };
    window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat' } };
    const asked = EC.confirmCaEpisodeEnd({ config: window.breakEscapeConfig, pollMs: 5 });
    const again = EC.confirmCaEpisodeEnd({ config: window.breakEscapeConfig, pollMs: 5 });
    await tick(30);
    assert.equal(overlay(), null, 'nothing opens over a conversation');
    window.MinigameFramework = { currentMinigame: null };
    await tick(30);
    assert.ok(overlay(), 'asked once the conversation closed');
    assert.equal(document.querySelectorAll(`#${EC.ENDING_CHECK_ID}`).length, 1);
    document.getElementById('ending-check-end').click();
    assert.equal(await asked, true);
    assert.equal(await again, true, 'the second caller got the same answer');
    window.MinigameFramework = FW;
});

test('endAfter: each pending global adds its line; a done one does not; End stays allowed', async () => {
    caOn();
    EC._resetEndingCheck();
    window.gameState = { globalVariables: { desk_done: false, call_done: true } };
    window.gameScenario = { social: { awarenessEpisode: { id: 'ca_t', stages: ['brief', 'defend', 'debrief'], endAfter: [
        { global: 'desk_done', line: 'Thandiwe wants a word at her desk before you go.' },
        { global: 'call_done', line: 'Ring Sam back.' }
    ] } } };
    window.MinigameFramework = { currentMinigame: null };
    const asked = EC.confirmCaEpisodeEnd({ config: window.breakEscapeConfig });
    assert.match(overlay().textContent, /Thandiwe wants a word at her desk before you go\./);
    assert.doesNotMatch(overlay().textContent, /Ring Sam back/);
    assert.ok(document.getElementById('ending-check-end'), 'End is still offered');
    document.getElementById('ending-check-end').click();
    assert.equal(await asked, true);
    window.MinigameFramework = FW;
});

test('a reload after the question restores the held button (endAfter does not change the hold)', async () => {
    caOn();
    EC._resetEndingCheck();
    window.gameState = { globalVariables: { desk_done: false } };
    window.gameScenario = { social: { awarenessEpisode: { id: 'ca_t', stages: ['brief', 'defend', 'debrief'], endAfter: [{ global: 'desk_done', line: 'x y z' }] } } };
    window.MinigameFramework = { currentMinigame: null };
    const asked = EC.confirmCaEpisodeEnd({ config: window.breakEscapeConfig });
    document.getElementById('ending-check-keep').click();
    await asked;
    const saved = { ...window.gameState.globalVariables };
    EC._resetEndingCheck();
    window.gameState = { globalVariables: { ...saved } };
    assert.equal(EC.restoreCaEpisodeHold({ config: window.breakEscapeConfig }), true);
    assert.equal(EC.hasHeldEnding(), true);
    window.MinigameFramework = FW;
});

// ── review R2 fixes (M-B / m-B) ───────────────────────────────────────────────────────

const resetCaWorld = (extra = {}) => {
    caOn();
    EC._resetEndingCheck();
    window.gameState = { globalVariables: {} };
    window.gameScenario = { social: { awarenessEpisode: { id: 'ca_t', stages: ['brief', 'defend', 'debrief'], ...extra } } };
};

test('m-B1: the closing scene itself does not hold the question; a stray scene does, and the closed flag is set before the wait', async () => {
    resetCaWorld();
    const self = { _sceneType: 'episode-runner' };
    window.MinigameFramework = { currentMinigame: self };
    const asked = EC.confirmCaEpisodeEnd({ config: window.breakEscapeConfig, ignore: self, pollMs: 5 });
    assert.ok(overlay(), 'opens at once, with no wait on itself');
    document.getElementById('ending-check-end').click();
    assert.equal(await asked, true);

    resetCaWorld();
    window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat', container: document.body } };
    EC.confirmCaEpisodeEnd({ config: window.breakEscapeConfig, pollMs: 5 });
    assert.equal(overlay(), null, 'waiting on a real conversation');
    assert.equal(window.gameState.globalVariables.__ca_debrief_closed, true, 'closed is set before the wait');
    const saved = { ...window.gameState.globalVariables };
    EC._resetEndingCheck();
    window.gameState = { globalVariables: { ...saved } };
    assert.equal(EC.restoreCaEpisodeHold({ config: window.breakEscapeConfig }), true, 'a reload during the wait keeps the held End the episode state');
    assert.equal(EC.hasHeldEnding(), true);
    window.MinigameFramework = FW;
});

test('m-B3: a scene whose container left the page does not hold the question; a stuck one is cut off by the cap', async () => {
    resetCaWorld();
    window.MinigameFramework = { currentMinigame: { _sceneType: 'x', container: { isConnected: false } } };
    const asked = EC.confirmCaEpisodeEnd({ config: window.breakEscapeConfig });
    assert.ok(overlay(), 'an orphaned scene is treated as closed');
    document.getElementById('ending-check-keep').click();
    await asked;

    resetCaWorld();
    window.MinigameFramework = { currentMinigame: { _sceneType: 'stuck', container: document.body } };
    const queue = [];
    let ticks = 0;
    const asked2 = EC.confirmCaEpisodeEnd({ config: window.breakEscapeConfig, schedule: (fn) => queue.push(fn) });
    while (queue.length && !overlay() && ticks < 10000) { ticks++; queue.shift()(); }
    assert.ok(overlay(), 'the question opens over a stuck scene');
    assert.ok(ticks <= EC.CA_WAIT_LIMIT + 1, `cut off after ${ticks} polls`);
    assert.ok(EC.CA_WAIT_LIMIT * EC.CA_WAIT_MS <= 90000, 'the cap is 90 seconds or less');
    document.getElementById('ending-check-end').click();
    await asked2;
    window.MinigameFramework = FW;
});

test('m-B4: the authored finished text leads the modal body, before the send-off', async () => {
    resetCaWorld();
    window.MinigameFramework = { currentMinigame: null };
    const asked = EC.confirmCaEpisodeEnd({ config: window.breakEscapeConfig, finished: "That's this part of Tarrowby's training done.", lines: ['Send-off line.'] });
    const paras = [...overlay().querySelectorAll('p')].map((n) => n.textContent);
    assert.equal(paras[0], "That's this part of Tarrowby's training done.");
    assert.equal(paras[1], 'Send-off line.');
    document.getElementById('ending-check-end').click();
    await asked;
    window.MinigameFramework = FW;
});

test('m-B4 on the real runner: strings.finished reaches the Finish modal', async () => {
    caOn();
    const ep = plain({ strings: { brief: 'b', finished: 'Part one of the training is done.' } });
    playDefend(ep);
    window.endingCheck.confirmCaEnd = (d) => EC.confirmCaEpisodeEnd({ ...d, ...fastDeps });
    click('.stub-finish');
    await tick(20);
    assert.match(overlay().textContent, /Part one of the training is done\./);
});

// ── the end is offered only after Finish (owner approved, Dec 2026) ─────────────────────────

const toasts = [];
const watchToasts = () => { toasts.length = 0; window.gameAlert = (...a) => { toasts.push(a); }; };
const WAITING = "Your results are still on the kiosk. Press Finish there when you've read them.";

test('CA X on the unfinished results: the note (whole), no end question, no closed flag, the results reopen with Finish', async () => {
    caOn();
    const ep = plain();
    playDefend(ep);
    watchToasts();
    window.endingCheck.confirmCaEnd = (d) => EC.confirmCaEpisodeEnd({ ...d, ...fastDeps });
    cur().close();                       // the X
    await tick(20);
    assert.equal(overlay(), null, 'no end question on the X');
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0][0], WAITING);
    assert.equal(toasts[0][4].whole, true, 'whole on a phone');
    assert.equal(toasts[0][4].staleIf(), false, 'still true while Finish is unpressed');
    assert.equal(window.episodeResultsWaiting(), true, 'the panel shows the kiosk as the next step');
    assert.notEqual(window.gameState.globalVariables.__ca_debrief_closed, true);
    assert.equal(EC.hasHeldEnding(), false, 'no End the episode button');
    assert.equal(EC.caEpisodeHeld(), true, 'the success screen stays held');
    assert.equal(M.readState(ep, stored(ep.id)).stage, 'debrief', 'the kiosk is still the next step');
    // any other close route (the framework closing the scene) does the same
    open(ep);
    assert.ok(q('.stub-finish'), 'the results again, with Finish');
    FW.forceCloseMinigame();
    await tick(20);
    assert.equal(scene(), null);
    assert.equal(overlay(), null);
    assert.equal(toasts.length, 2);
    // Finish asks once; Keep, reopen the finished panel, re-read and close asks nothing new
    open(ep);
    click('.stub-finish');
    await tick(20);
    assert.equal(document.querySelectorAll(`#${EC.ENDING_CHECK_ID}`).length, 1, 'asked once on Finish');
    assert.equal(toasts.filter((t) => t[0] === WAITING).length, 2, 'Finish raises no waiting note');
    assert.equal(toasts[0][4].staleIf(), true, 'a note still held in the queue is dropped after Finish');
    assert.equal(window.episodeResultsWaiting(), false, 'nothing waits after Finish');
    document.getElementById('ending-check-keep').click();
    await tick(5);
    open(ep);
    click('.epr-reread');
    cur().close();
    await tick(20);
    assert.equal(overlay(), null, 'a re-read close asks nothing');
    assert.equal(toasts.filter((t) => t[0] === WAITING).length, 2, 'a re-read is not an unfinished read');
    while (FW.currentMinigame) FW.forceCloseMinigame();
    window.gameAlert = () => {};
});

test('reload after the X: nothing held or lost, the results come back with Finish, which asks', async () => {
    caOn();
    const ep = plain();
    playDefend(ep);
    window.endingCheck.confirmCaEnd = (d) => EC.confirmCaEpisodeEnd({ ...d, ...fastDeps });
    cur().close();
    await tick(20);
    const saved = JSON.parse(JSON.stringify(window.gameState.globalVariables));
    EC._resetEndingCheck();
    window.gameState = { globalVariables: saved };
    assert.equal(EC.restoreCaEpisodeHold({ config: window.breakEscapeConfig }), false, 'nothing to restore');
    assert.ok(stored(ep.id).defend, 'the round is kept');
    open(ep);
    click('.stub-finish');
    await tick(20);
    assert.ok(overlay(), 'Finish after the reload asks');
    document.getElementById('ending-check-end').click();
    await tick(5);
    assert.equal(EC.caEpisodeEnded(), true);
});

test('a save from before this change (X set the closed flag, debrief not done) keeps its End button and Finish still asks', async () => {
    caOn();
    const ep = plain();
    playDefend(ep);
    while (FW.currentMinigame) FW.forceCloseMinigame();
    EC._resetEndingCheck();
    const legacy = JSON.parse(JSON.stringify(window.gameState.globalVariables));
    legacy.__ca_debrief_closed = true;
    assert.ok(!legacy[M.stateKey(ep.id)].done.includes('debrief'), 'precondition: the debrief is not done');
    window.gameState = { globalVariables: legacy };
    assert.equal(EC.restoreCaEpisodeHold({ config: window.breakEscapeConfig }), true, 'the old hold is honoured');
    assert.equal(EC.hasHeldEnding(), true);
    open(ep);
    assert.ok(q('.stub-finish'), 'the results are back with Finish');
    window.endingCheck.confirmCaEnd = (d) => EC.confirmCaEpisodeEnd({ ...d, ...fastDeps });
    click('.stub-finish');
    await tick(20);
    assert.ok(overlay(), 'Finish asks again');
    document.getElementById('ending-check-end').click();
    await tick(5);
    assert.equal(EC.caEpisodeEnded(), true);
    assert.equal(EC.hasHeldEnding(), false);
});

test('a CA step-away episode: X still marks debriefSeen, the success screen stays held until Finish and End', async () => {
    caOn();
    const ep = fullEpisode();
    playDefend(ep, { kit_defend_done: true });
    click('.epr-carry-on');
    window.endingCheck.confirmCaEnd = (d) => EC.confirmCaEpisodeEnd({ ...d, ...fastDeps });
    cur().close();
    await tick(20);
    assert.equal(stored(ep.id).debriefSeen, true, 'the office mappings still run on the X');
    assert.equal(stepAwayHoldNow(), false);
    assert.equal(SS.successScreenHeld(), true, 'the CA end hold keeps the success screen back');
    assert.equal(overlay(), null);
    open(ep);
    click('.stub-finish');
    await tick(20);
    document.getElementById('ending-check-end').click();
    await tick(5);
    assert.equal(SS.successScreenHeld(), false, 'released after Finish and End');
});

test('the waiting note is CA only: a non-CA game and a facilitated run close as before', async () => {
    for (const [ca, extra] of [[false, {}], [true, { facilitated: true }]]) {
        caOn(ca);
        EC._resetEndingCheck();
        const ep = plain(extra);
        playDefend(ep);
        watchToasts();
        if (q('.epr-resume')) click('.epr-resume');
        assert.ok(q('.stub-finish'), 'at the debrief');
        cur().close();
        await tick(5);
        assert.equal(toasts.length, 0, `no note (ca ${ca}, ${JSON.stringify(extra)})`);
        assert.equal(overlay(), null);
    }
    window.gameAlert = () => {};
    caOn();
});

test('CA R5 engfu: the default finished text is "That\'s the episode done." and the old copy is gone', () => {
    const src = readFileSync(join(js, 'minigames/episode-runner/episode-runner-minigame.js'), 'utf8');
    assert.match(src, /const CA_FINISHED_TEXT = "That's the episode done\."/);
    assert.ok(!src.includes('Close this screen to look around'));
});

test('CA reopen after "Keep looking around": the finished panel offers End the episode and it ends the held episode (Femi R1205 finding 5)', async () => {
    caOn();
    EC._resetEndingCheck();
    const ep = plain();
    playDefend(ep);
    window.endingCheck.confirmCaEnd = (d) => EC.confirmCaEpisodeEnd({ ...d, ...fastDeps });
    click('.stub-finish');
    await tick(20);
    assert.ok(overlay(), 'the Episode complete question opened');
    // The player keeps looking around: the CA ending stays held, waiting for the way back.
    document.getElementById('ending-check-keep').click();
    assert.equal(EC.hasHeldEnding(), true, 'the CA ending is held after Keep looking around');
    assert.equal(EC.caEpisodeHeld(), true, 'the episode has not ended yet');
    // Reopen the kiosk on the finished episode (the live session still holds the CA ending).
    while (FW.currentMinigame) FW.forceCloseMinigame();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip', 'defend', 'debrief'] } });
    open(ep);
    assert.ok(q('.epr-finished'), 'the finished panel shows on reopen');
    const endBtn = q('.epr-end-episode');
    assert.ok(endBtn, 'the finished panel offers End the episode while the ending is held');
    assert.equal(endBtn.textContent, 'End the episode');
    endBtn.click();
    assert.equal(EC.caEpisodeEnded(), true, 'clicking End the episode ends the held episode');
    assert.equal(EC.hasHeldEnding(), false, 'the hold is spent');
    assert.equal(scene(), null, 'the kiosk closed');
    EC._resetEndingCheck();
});

const reopenFinished = (ep) => {
    while (FW.currentMinigame) FW.forceCloseMinigame();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip', 'defend', 'debrief'] } });
    open(ep);
    assert.ok(q('.epr-finished'), 'the finished panel shows on reopen');
};

test('CA world with nothing held: the finished panel has no End the episode button (hasHeld guard, ca04-m2)', () => {
    caOn();
    EC._resetEndingCheck();
    assert.equal(EC.caEpisodeHeld(), true, 'precondition: caHeld() alone is true in a fresh CA world');
    assert.equal(EC.hasHeldEnding(), false, 'precondition: nothing is held');
    const ep = plain();
    reopenFinished(ep);
    assert.equal(q('.epr-end-episode'), null, 'no button while no ending is held, even though caHeld() is true');
    while (FW.currentMinigame) FW.forceCloseMinigame();
    EC._resetEndingCheck();
});

test('CA reopen after End the episode: the button is gone (hold spent, ca04-m2)', async () => {
    caOn();
    EC._resetEndingCheck();
    const ep = plain();
    playDefend(ep);
    window.endingCheck.confirmCaEnd = (d) => EC.confirmCaEpisodeEnd({ ...d, ...fastDeps });
    click('.stub-finish');
    await tick(20);
    document.getElementById('ending-check-keep').click();
    reopenFinished(ep);
    q('.epr-end-episode').click();
    assert.equal(EC.caEpisodeEnded(), true);
    reopenFinished(ep);
    assert.equal(q('.epr-end-episode'), null, 'no button after the episode has ended');
    while (FW.currentMinigame) FW.forceCloseMinigame();
    EC._resetEndingCheck();
});

test('CA world, a hold exists but the CA episode is not held: no End the episode button (caHeld guard, ca04-m2)', async () => {
    caOn();
    EC._resetEndingCheck();
    const ep = plain();
    playDefend(ep);
    window.endingCheck.confirmCaEnd = (d) => EC.confirmCaEpisodeEnd({ ...d, ...fastDeps });
    click('.stub-finish');
    await tick(20);
    document.getElementById('ending-check-keep').click();
    assert.equal(EC.hasHeldEnding(), true, 'precondition: an ending is held');
    // The CA release flag is set but the held ending remains (the shape a non-CA hold would take).
    const real = window.endingCheck.caHeld;
    window.endingCheck.caHeld = () => false;
    reopenFinished(ep);
    assert.equal(q('.epr-end-episode'), null, 'the button needs the CA hold, not just any hold');
    window.endingCheck.caHeld = real;
    while (FW.currentMinigame) FW.forceCloseMinigame();
    EC._resetEndingCheck();
});

test('a non-CA finished panel never shows the End the episode button', () => {
    caOn(false);
    EC._resetEndingCheck();
    const ep = plain();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip', 'defend', 'debrief'] } });
    open(ep);
    assert.ok(q('.epr-finished'), 'the finished panel shows');
    assert.equal(q('.epr-end-episode'), null, 'no End the episode button outside a CA world');
    while (FW.currentMinigame) FW.forceCloseMinigame();
    EC._resetEndingCheck();
});

// ── one Start screen before a check ──────────────────────────────────────────
test('check: the kiosk opens the inbox at once, asking it to say the answers are recorded', async () => {
    caOn(false);
    const ep = checkEpisode();
    setup(ep);
    let asked = null;
    open(ep, { deps: { ...deps, startTriage(lockable, options) { asked = options; return deps.startTriage(lockable, options); } } });
    await tick(5);
    assert.equal(scene(), 'inbox-triage', 'no launch card to press first');
    assert.equal(asked.answersRecorded, true);
    // Closed part way: the stage stays, nothing reopens by itself, and the kiosk goes straight back in.
    FW.forceCloseMinigame();
    await tick(5);
    assert.equal(scene(), null);
    open(ep);
    await tick(5);
    assert.equal(scene(), 'inbox-triage');
});

test('check: a launch that fails leaves the Start card with the reason', async () => {
    const ep = checkEpisode();
    setup(ep);
    open(ep, { deps: { ...deps, startTriage: () => null } });
    assert.equal(q('.epr-launch'), null, 'no card before the launch is tried');
    await tick(5);
    assert.equal(scene(), 'episode-runner');
    assert.equal(q('.epr-launch').textContent, 'Start');
    assert.ok(q('.epr-notice').textContent);
});

test('check: authored card words keep the card, and so does a facilitated run; a finished check stays finished', async () => {
    for (const extra of [{ strings: { stages: { check: { text: 'Own words' } } } }, { facilitated: true }]) {
        const ep = checkEpisode(extra);
        setup(ep);
        open(ep);
        await tick(5);
        assert.equal(scene(), 'episode-runner');
        assert.ok(q('.epr-launch'));
    }
    const ep = checkEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['check'] } });
    open(ep);
    await tick(5);
    assert.equal(scene(), 'episode-runner');
    assert.equal(q('.epr-launch'), null);
});
