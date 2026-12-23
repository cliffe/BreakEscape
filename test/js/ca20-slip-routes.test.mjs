// ca20 slip scene (slipOnly): the real rendered ca20_remote_and_mobile_working shell's episode config, Chidi's mappings and the shared
// chidi_okeke_ambient ink, driven through the A1 harness (copied from ca04-slip-routes.test.mjs).
// Run with: node test/js/ca20-slip-routes.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';
import { createRequire } from 'node:module';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'episode-slip-beat-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/episode-runner-minigame.js', 'minigames/pretext-prep/pretext-hint.js', 'minigames/episode-runner/episode-model.js', 'minigames/episode-runner/desk-mode.js',
    'minigames/helpers/step-stepper.js',
    'minigames/episode-runner/step-strip.js', 'minigames/episode-runner/flip-view.js',
    'utils/global-condition.js', 'utils/parse-literal.js','minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/role-swap.js', 'systems/episode-starter.js',
    'systems/awareness-measure.js', 'systems/global-writer.js', 'systems/triage-starter.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js', 'systems/phish-rules.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'ui/influence-bar.js', 'systems/social-influence.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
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
const { buildTriageMessages, withResolvedTruth } = await load('minigames/inbox-triage/triage-messages.js');
const { scoreTriage } = await load('minigames/inbox-triage/triage-scoring.js');
const { startEpisodeRunner, stepAwayHoldNow, STEP_AWAY_HOLD } = await load('systems/episode-starter.js');
const SS = await load('ui/success-screen.js');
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
// A twin that does not author stepAway (every twin built before ca16's lever): no panel.
const twinEpisode = () => ({ ...fullEpisode(), id: 'e1_fixture_defend', variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'], stepAway: undefined });
// A twin that authors stepAway: true (ca16 defend twin): the panel shows after the defend stage.
const twinStepAwayEpisode = () => ({ ...twinEpisode(), stepAway: true });
const checkEpisode = (extra = {}) => ({ id: 'pre_fixture', variant: 'full', stages: ['check'], conclusionTaskId: 'finish_check',
    defend: { setId: 'fixture_inbox', stage: 'pre' }, ...extra });
const defendSet = (epId = 'e1_fixture') => ({
    id: 'fixture_inbox', scoringProfile: 'awareness', outcome: { setGlobalPrefix: `episode_${epId}_defend_`, passPercent: 0 },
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
const timers = [];
const fireTimers = (ms) => { for (const t of timers.filter((x) => x.live && x.ms === ms)) { t.live = false; t.fn(); } };
const liveTimers = () => timers.filter((t) => t.live);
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
    now: () => 1234,
    schedule: (fn, ms) => { const h = { fn, ms, live: true }; timers.push(h); return h; },
    clearScheduled: (h) => { if (h) h.live = false; }
};

function setup(episode, globals = {}) {
    while (FW.currentMinigame) FW.forceCloseMinigame();
    document.body.innerHTML = '';
    events.length = 0;
    listeners.clear();
    errors.length = 0;
    timers.length = 0;
    calls.debrief = []; calls.measure = [];
    window.gameState = { globalVariables: { [M.stateKey(episode.id)]: {}, se_awareness_records: {}, kit_defend_done: false, ...globals } };
    window.gameScenario = { social: { awarenessEpisode: episode, triageSets: [defendSet(episode.id)] } };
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
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: M.stagesFor(ep).filter((s) => s !== 'defend' && s !== 'debrief') }, ...globals });
    open(ep, opts);
    click('.epr-launch');
    assert.ok(scene() === 'inbox-triage');
    cur().gameResult = { setId: 'fixture_inbox', percent: 50, reportRate: 0.5, verifyCount: 0, answers: ANSWERS.map((a) => ({ ...a })) };
    cur().complete(true);
}



// ── the real shell ───────────────────────────────────────────────────────────
const inkRoot = join(here, '../../scenarios/_office_kit/ink');
const { Story } = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const chidiJson = readFileSync(join(inkRoot, 'chidi_okeke_ambient.json'), 'utf8').replace(/^﻿/, '');
const { scenario, error } = renderScenario('ca20_remote_and_mobile_working');
const skip = error || false;
const DONE = 'kit_ca20_done';
const CHOICE = 'kit_ca20_login_choice';
const epOf = () => ({ ...scenario.social.awarenessEpisode, defend: { setId: 'fixture_inbox', stage: null, reportAlwaysVisible: true } });
const chidi = () => npcsOf(scenario).find((x) => x.id === 'kit_chidi_okeke');
// The generator appends a "done while only heard" clone last (item 13); these older tests predate it.
const list = () => chidi().eventMappings.filter((m) => !/_heard === true/.test(m.condition || '') || !/=== ''/.test(m.condition || ''));
const host = () => npcsOf(scenario).find((x) => x.id === 'kit_host' || (x.eventMappings || []).some((m) => m.eventPattern === 'episode_step_away'));
const setGlobal = (name, value) => {
    window.gameState.globalVariables[name] = value;
    window.eventDispatcher.emit(`global_variable_changed:${name}`, { name, value });
};
const saveLands = (caught) => { window.gameState.globalVariables.kit_key_caught = caught; setReady(); };
const buttons = () => [...cur().container.querySelectorAll('.epr-body button')].map((b) => b.className);
const fires = (x, g, v = true) => new Function('value', 'globalVars', `return ${x.condition}`)(v, g);
const runInk = (vars, start = 'start') => {
    const s = new Story(chidiJson);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(start);
    let text = '';
    while (s.canContinue) text += s.Continue();
    return { s, text, lines: text.split('\n').filter((l) => l.startsWith('Chidi Okeke:')) };
};
const SLIP_BARK = "Come over here. The service desk flagged your sign-in.";
const CLOSING = {
    close: "The service desk locked it. They're checking nothing is set to send your mail elsewhere.",
    signin: "Someone set your mail to forward. A new password won't stop it.",
    xclose: "I'll ask the service desk to lock it, then."
};
const live = { kit_ca20_there: true, kit_ca20_out: true, kit_quiet: true, kit_ca20_login_choice: '', kit_ca20_done: false, kit_ca20_login_talked: false };

test('ca20: the beat is slipOnly, explicit, and carries the slip card strings', { skip }, () => {
    const raw = scenario.social.awarenessEpisode;
    assert.equal(raw.stepAway, undefined, 'the legacy flag is gone');
    const beats = M.stepAwayBeats(raw);
    const b = beats.find((x) => x.id === 'see_the_login_ca20');
    assert.ok(b, `the slip beat is present among ${beats.map((x) => x.id).join(', ')}`);
    assert.equal(beats[beats.length - 1].id, 'see_the_login_ca20', 'the slip beat is appended after the existing beats');
    const want = { id: 'see_the_login_ca20', after: 'defend', event: 'episode_step_away', readyGlobal: 'kit_defend_done', doneGlobal: DONE, slipGlobal: 'kit_key_caught',
        slipOnly: true, pickedKey: 'stepAwayPicked', strings: 'stepAway', facilitated: true, resumeOnDone: true, resumeGraceMs: 6000 };
    assert.deepEqual(Object.fromEntries(Object.keys(want).map((k) => [k, b[k]])), want);
    assert.equal(raw.strings.stepAwaySlipHeading, 'Chidi needs a word');
    assert.equal(raw.strings.stepAwaySlip, "The service desk has flagged your account. Chidi is waiting.");
    assert.equal(raw.strings.stepAwaySlipGo, 'Go and see');
    assert.equal(raw.strings.stepAwaySaving, 'Saving your result. The office opens in a moment.');
});

test('ca20: a slip run shows the slip card (Go only), Go, the hold, then the debrief once the scene is done', { skip }, () => {
    const ep = epOf();
    playDefend(ep, { kit_key_caught: false, [DONE]: false });
    assert.ok(q('.epr-slip-saving'));
    assert.deepEqual(buttons(), []);
    saveLands(false);
    assert.ok(q('.epr-slip-card'));
    assert.equal(q('.epr-heading').textContent, 'Chidi needs a word');
    assert.equal(q('.epr-text').textContent, "The service desk has flagged your account. Chidi is waiting.");
    assert.equal(q('.epr-look-up').textContent, 'Go and see');
    assert.deepEqual(buttons(), ['epr-button aw-button epr-look-up'], 'no Skip on a slip');
    click('.epr-look-up');
    assert.equal(stored(ep.id).stepAwayPickedVia, 'lookup');
    assert.equal(named('episode_step_away').length, 1);
    open(ep);
    assert.ok(q('.epr-debrief-hold'), 'held behind the scene');
    assert.equal(calls.debrief.length, 0);
    setGlobal(DONE, true);
    assert.equal(calls.debrief.length, 1, 'the debrief opens once the scene is done');
});

test('ca20: a clean run has no card, no Go and no Skip: it carries straight on to the debrief and no step-away event fires', { skip }, () => {
    const ep = epOf();
    playDefend(ep, { kit_key_caught: false, [DONE]: false });
    saveLands(true);
    assert.ok(q('.epr-slip-card') === null, 'no slip card');
    assert.ok(q('.epr-look-up') === null, 'no Go button');
    assert.ok(q('.epr-carry-on') === null, 'no Skip button');
    assert.equal(named('episode_step_away').length, 0, 'the world beat never fires');
    assert.equal(calls.debrief.length, 1, 'the debrief opens at once');
});

test('ca20: the walk mappings suspend, walk to (3,6) and resume once each', { skip }, () => {
    const l = list();
    assert.equal(l.filter((m) => m.needs === 'suspend').length, 1);
    assert.equal(l.filter((m) => m.needs === 'resume').length, 1);
    const walk = l.filter((m) => m.patrolOverride);
    assert.equal(walk.length, 1);
    assert.deepEqual(walk[0].patrolOverride.targetTile, { x: 3, y: 6 });
    assert.equal(walk[0].eventPattern, 'global_variable_changed:kit_ca20_out');
    assert.ok(l.findIndex((m) => m.needs === 'suspend') < l.findIndex((m) => m.patrolOverride));
    assert.ok(l.findIndex((m) => m.patrolOverride) < l.findIndex((m) => m.needs === 'resume'));
    assert.ok([...l.filter((m) => m.needs || m.patrolOverride)].every((m) => m.onceOnly === true));
});

test("ca20: Chidi's slip bark and its reload copy come last-but-one and last, slip-only, and open the visit knot", { skip }, () => {
    const l = list();
    const [live1, silent, reload] = l.slice(-3);
    assert.deepEqual([live1.eventPattern, reload.eventPattern], ['global_variable_changed:kit_ca20_there', 'game_loaded']);
    assert.equal(silent.setGlobal[CHOICE], 'silent', 'the done-while-asked mapping sits between them');
    for (const m of [live1, reload]) {
        assert.equal(m.bark, SLIP_BARK);
        assert.equal(m.targetKnot, 'ca20_visit');
        assert.equal(m.onceOnly, true);
        assert.equal(m.delayMs, 5500);
        assert.equal(m.whenPerceivable, true);
        assert.ok(m.bark.split(/\s+/).length <= 10);
    }
    assert.equal(live1.setGlobal.kit_ca20_called, true);
    const g = { ...live, kit_ca20_asked: true };
    assert.equal(fires(live1, { ...g, kit_key_caught: false }), true);
    assert.equal(fires(live1, { ...g, kit_key_caught: true }), false, 'never on a clean run');
    assert.equal(fires(reload, { ...g, kit_key_caught: false }), true);
    assert.equal(fires(reload, { ...g, kit_key_caught: false, kit_ca20_called: true }), false, 'no replay after the live bark');
    assert.equal(fires(reload, { ...g, kit_key_caught: false, [CHOICE]: 'asked' }), false, 'not mid-chat');
    assert.equal(fires(reload, { ...g, kit_key_caught: false, kit_ca20_login_talked: true }), false, 'not after X');
    assert.equal(fires(reload, { ...g, kit_key_caught: false, [DONE]: true }), false, 'not after done');
});

test('ca20: the three closing barks are exclusive, on done, one per outcome, and silent for a clean run or a silent pick', { skip }, () => {
    const l = list();
    const closing = Object.fromEntries(Object.entries(CLOSING).map(([k, b]) => [k, l.filter((m) => m.bark === b)]));
    for (const [k, ms] of Object.entries(closing)) {
        assert.equal(ms.length, 1, `${k}: one mapping, no reload copy`);
        assert.equal(ms[0].eventPattern, `global_variable_changed:${DONE}`);
        assert.equal(ms[0].onceOnly, true);
        assert.equal(ms[0].delayMs, 1000);
        assert.ok(CLOSING[k].split(/\s+/).length <= 12, `${k}: 12 words or fewer`);
        assert.ok(!ms[0].targetKnot, `${k}: a plain bark`);
    }
    const state = (over) => ({ ...live, kit_key_caught: false, ...over });
    const speaking = (g) => Object.entries(closing).filter(([, [m]]) => fires(m, g)).map(([k]) => k);
    assert.deepEqual(speaking(state({ [CHOICE]: 'close' })), ['close']);
    assert.deepEqual(speaking(state({ [CHOICE]: 'signin' })), ['signin']);
    assert.deepEqual(speaking(state({ [CHOICE]: '', kit_ca20_login_talked: true })), ['xclose']);
    assert.deepEqual(speaking(state({ [CHOICE]: 'silent' })), [], 'Say nothing gets no closing line');
    assert.deepEqual(speaking(state({ [CHOICE]: 'silent', kit_ca20_login_talked: true })), ['xclose'], 'the lapse writing silent after an X-close still gets the X-close line');
    assert.deepEqual(speaking(state({ [CHOICE]: '', kit_ca20_login_talked: false })), [], 'never talked: nothing');
    for (const c of ['close', 'signin']) assert.deepEqual(speaking(state({ [CHOICE]: c, kit_key_caught: true })), [], 'a clean run hears none');
    assert.equal(fires(closing.close[0], state({ [CHOICE]: 'close' }), false), false, 'only when done turns true');
    assert.equal(fires(closing.close[0], state({ [CHOICE]: 'close', kit_ca20_out: false })), false, 'only while out');
});

test('ca20: no two barks on the same event and delay can both fire, and no bark on Chidi has a delay collision', { skip }, () => {
    const barks = list().filter((m) => m.bark);
    const states = [];
    for (const c of ['', 'asked', 'close', 'signin', 'silent']) for (const t of [true, false]) for (const k of [true, false]) for (const d of [true, false]) states.push({ ...live, [CHOICE]: c, kit_ca20_login_talked: t, kit_key_caught: k, kit_ca20_asked: true, [DONE]: d });
    for (const g of states) {
        const on = barks.filter((m) => fires(m, g));
        const byKey = new Map();
        for (const m of on) byKey.set(`${m.eventPattern}|${m.delayMs || 0}`, (byKey.get(`${m.eventPattern}|${m.delayMs || 0}`) || 0) + 1);
        for (const [key, n] of byKey) assert.equal(n, 1, `${key} would fire ${n} barks at once in ${JSON.stringify(g)}`);
    }
});

test('ca20: the done-after-ask mapping writes silent only while the chat is open (asked), on a slip, once', { skip }, () => {
    const m = list().slice(-2)[0];
    assert.equal(m.eventPattern, `global_variable_changed:${DONE}`);
    assert.equal(m.onceOnly, true);
    const base = { ...live, [CHOICE]: 'asked', kit_key_caught: false };
    assert.equal(fires(m, base), true);
    assert.equal(fires(m, { ...base, [CHOICE]: 'close' }), false, 'a made choice is never overwritten');
    assert.equal(fires(m, { ...base, [CHOICE]: '' }), false);
    assert.equal(fires(m, { ...base, kit_key_caught: true }), false);
    assert.equal(fires(m, base, false), false);
});

test('ca20: the choice sets done after 4 s, and the X-close mapping empties an asked choice and records talked', { skip }, () => {
    const l = list();
    const sets = l.find((m) => m.eventPattern === `global_variable_changed:${CHOICE}`);
    assert.deepEqual(sets.setGlobal, { [DONE]: true });
    assert.equal(sets.delayMs, 4000);
    assert.equal(fires(sets, { ...live }, 'close'), true);
    assert.equal(fires(sets, { ...live }, 'asked'), false, 'asked is not an answer');
    assert.equal(fires(sets, { ...live }, ''), false);
    const x = l.find((m) => m.eventPattern === 'conversation_closed:kit_chidi_okeke');
    assert.equal(x.setGlobal.kit_ca20_login_talked, true);
    assert.equal(x.setGlobal[CHOICE], '');
    assert.equal(fires(x, { ...live, [CHOICE]: 'asked' }), true);
    assert.equal(fires(x, { ...live, [CHOICE]: 'close' }), false);
    assert.ok(l.indexOf(x) < l.indexOf(sets), 'X-close is before the choice-sets-done mapping');
});

test('ca20: the host opens the login aim on a slip only, and finishes the task on done', { skip }, () => {
    const all = npcsOf(scenario).flatMap((n) => n.eventMappings || []);
    const unlock = all.find((m) => m.eventPattern === 'episode_step_away' && m.unlockAim === 'see_the_login_aim');
    assert.ok(unlock, 'unlock mapping present');
    assert.equal(fires(unlock, { kit_defend_done: true, kit_key_caught: false }), true);
    assert.equal(fires(unlock, { kit_defend_done: true, kit_key_caught: true }), false);
    const complete = all.find((m) => m.completeTask === 'see_login_ca20');
    assert.ok(complete, 'complete mapping present');
    assert.equal(complete.eventPattern, `global_variable_changed:${DONE}`);
    const aim = scenario.objectives.find((a) => a.aimId === 'see_the_login_aim');
    assert.ok(aim && aim.tasks[0].taskId === 'see_login_ca20');
    assert.notEqual(aim.status, 'active', 'the aim starts locked: a clean run never sees it');
});

test('ca20: the visit plays on a slip with an empty choice, three lines then the question, and not on a clean run or after done', { skip }, () => {
    const base = { kit_ca20_out: true, kit_ca20_asked: true };
    const slip = runInk({ ...base, kit_key_caught: false }, 'ca20_visit');
    assert.equal(slip.lines.length, 4, 'three consequence lines, then the question');
    assert.match(slip.lines[1], /Someone got it from that Wi-Fi page that asked for your password/);
    assert.match(slip.lines[0], /The service desk flagged a sign-in/);
    assert.match(slip.lines[2], /reading your mail/, 'the visit sets up the mail access that the wrong path leaves open');
    assert.match(slip.lines[3], /What do you do about the account\?/);
    assert.equal(slip.s.currentChoices.length, 3);
    assert.equal(slip.s.variablesState[CHOICE], 'asked');
    const clean = runInk({ ...base, kit_key_caught: true }, 'ca20_visit');
    assert.ok(!clean.text.includes('Someone got it from that Wi-Fi page that asked for your password'));
    const stale = runInk({ ...base, kit_key_caught: false, [DONE]: true }, 'ca20_visit');
    assert.ok(!stale.text.includes('Someone got it from that Wi-Fi page that asked for your password'));
    assert.match(stale.text, /Chidi|Wi-Fi|account/);
    const again = runInk({ ...base, kit_key_caught: false, [CHOICE]: 'asked' }, 'ca20_visit');
    assert.ok(!again.text.includes('Someone got it from that Wi-Fi page that asked for your password'), 'no replay once asked');
});

test('ca20: neither tail timer can write silent once the scene has marked the question asked', { skip }, () => {
    const s = new Story(chidiJson);
    s.variablesState.kit_ca20_out = true; s.variablesState.kit_ca20_asked = true; s.variablesState.kit_key_caught = false;
    s.ChoosePathString('ca20_visit');
    s.Continue();
    assert.equal(s.variablesState[CHOICE], '', 'the visit head no longer writes asked');
    assert.equal(s.variablesState.kit_ca20_login_heard, true);
    assert.notEqual(s.variablesState.kit_ca20_login_talked, true, 'the visit head never sets talked');
    while (s.canContinue) s.Continue();
    assert.equal(s.variablesState[CHOICE], 'asked', 'the question knot writes asked');
    const t = []; const w = (o) => { if (Array.isArray(o)) o.forEach(w); else if (o && typeof o === 'object') { if (typeof o.id === 'string' && o.startOnGlobal) t.push(o); Object.values(o).forEach(w); } }; w(scenario);
    for (const id of ['kit_ca20_t_tail', 'kit_ca20_t_tail_slip']) {
        const tm = t.find((x) => x.id === id);
        assert.equal(new Function('globalVars', `return ${tm.condition}`)({ [CHOICE]: 'asked', kit_key_caught: false }), false, id);
        assert.equal(new Function('globalVars', `return ${tm.condition}`)({ [CHOICE]: 'asked', kit_key_caught: true }), false, id);
    }
});

test('ca20: real reopen path: after an X-close the saved story resumes at the question, the visit lines do not replay', { skip }, () => {
    const s = new Story(chidiJson);
    for (const [k, v] of Object.entries({ kit_ca20_out: true, kit_ca20_asked: true, kit_key_caught: false })) s.variablesState[k] = v;
    s.ChoosePathString('ca20_visit');
    let first = '';
    while (s.canContinue) first += s.Continue();
    assert.match(first, /Someone got it from that Wi-Fi page that asked for your password/);
    const saved = s.state.toJson();
    const r = new Story(chidiJson);
    r.state.LoadJson(saved);
    r.variablesState[CHOICE] = '';
    const knot = r.currentChoices[0].sourcePath.split('.')[0];
    assert.equal(knot, 'ca20_login', 'the choices belong to ca20_login, which is the knot a reopen re-enters');
    r.ChoosePathString(knot);
    let again = '';
    while (r.canContinue) again += r.Continue();
    assert.ok(!again.includes('Someone got it from that Wi-Fi page that asked for your password'));
    assert.match(again, /What do you do about the account\?/);
    assert.equal(r.variablesState[CHOICE], 'asked');
    r.ChooseChoiceIndex(0);
    while (r.canContinue) r.Continue();
    assert.equal(r.variablesState[CHOICE], 'close');
});

test('ca20: the three buttons, in order, and no line flags the answer', { skip }, () => {
    const v = runInk({ kit_ca20_out: true, kit_ca20_asked: true, kit_key_caught: false }, 'ca20_visit');
    const texts = v.s.currentChoices.map((c) => c.text);
    assert.deepEqual(texts, ['Ask the service desk to lock it', 'Change my password and carry on', '[Say nothing]']);
    assert.ok(!/draft against|would have caught|the safe|the right/i.test(v.text));
});

test('ca20: the generated slip mappings are the last of the kit mappings', { skip }, () => {
    const l = list();
    const first = l.findIndex((m) => m.bark === SLIP_BARK);
    assert.ok(first > 0);
    assert.ok(l.slice(first).every((m) => /kit_key_caught !== true/.test(m.condition || '') || /called !== true/.test(m.condition || '')), 'only slip mappings (and their copy) follow');
});
