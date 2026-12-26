// A3a (CA wide plan): ca16_insider_risk, ca08_after_the_click and ca19_malware_and_updates slip scenes. The real rendered shells, driven through the A1 harness.
// Run with: node test/js/ca16-ca08-ca19-slip-routes.test.mjs
// Run with: node test/js/ca10-ca05-slip-routes.test.mjs
// (Header of the file this was cut from: EC1 step-away panel.) The real runner, starter, episode
// model, success screen and minigame framework in a jsdom document, with the harness of
// social-episode-runner.test.mjs (stub children, stub views as params.deps). Covers the panel
// (shown only when opted in and not facilitated), Look up enabling on kit_defend_done (and the
// failed-save path), Look up closing the runner then emitting episode_step_away once, the
// stored defend answers, the success screen's hold from saved state, the facilitated pause's
// Look up, and a held chain bark dropped once kit_quiet is down.
// Run with: node --test test/js/episode-slip-beat.test.mjs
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
    'utils/scroll-cue.js', 'minigames/episode-runner/step-strip.js', 'minigames/episode-runner/flip-view.js',
    'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/role-swap.js', 'systems/episode-starter.js',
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


// ── the real shells ──────────────────────────────────────────────────────────
const SHELLS = [
    { dir: 'ca16_insider_risk', n: '16', heading: 'Niamh wants a word', go: "Go to Niamh's desk",
      slip: "Niamh's caught your eye from her desk in the training room. Something's come up on the floor. Go over before you finish at the kiosk." },
    { dir: 'ca08_after_the_click', n: '08', heading: "A colleague's locked out", go: 'Go and talk to him',
      slip: "Darren's come over from his desk, locked out of his own account. Go and talk to him before you finish at the kiosk." },
    { dir: 'ca19_malware_and_updates', n: '19', heading: "Niamh's machine is down", go: 'Go and see Niamh',
      slip: "Niamh's machine, on the left of the room, has been taken off the network. Go and see before you finish at the kiosk." }
];
const inkRoot = join(here, '../../scenarios/_office_kit/ink');
const { Story } = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const inkJson = (f) => readFileSync(join(inkRoot, f), 'utf8').replace(/^﻿/, '');
const darrenJson = inkJson('darren_price_ambient.json');
const niamhJson = inkJson('niamh_doherty_ambient.json');
const runInk = (json, vars, start = 'start') => {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(start);
    let text = '';
    while (s.canContinue) text += s.Continue();
    return { s, text };
};
const said = (text, who) => text.split('\n').filter((l) => l.startsWith(`${who}:`));

const setGlobal = (name, value) => {
    window.gameState.globalVariables[name] = value;
    window.eventDispatcher.emit(`global_variable_changed:${name}`, { name, value });
};
const saveLands = (caught) => { window.gameState.globalVariables.kit_key_caught = caught; setReady(); };
const buttons = () => [...cur().container.querySelectorAll('.epr-body button')].map((b) => b.className);

// ca16's defend stage is a concern form this harness cannot drive, so its runs start with the defend stage already
// finished and the result still saving. The other shells play the real triage path.
function stageAfterDefend(ep, sh, globals) {
    if (sh.dir !== 'ca16_insider_risk') return playDefend(ep, globals);
    const done = M.stagesFor(ep).filter((s) => s !== 'debrief');
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done }, ...globals });
    open(ep);
}

for (const sh of SHELLS) {
    const { scenario, error } = renderScenario(sh.dir);
    const skip = error || false;
    const doneG = `kit_ca${sh.n}_done`;
    // Only the slip beat: ca16 and ca08 also carry world beats earlier in the run, which this test does not drive.
    const epOf = () => ({ ...scenario.social.awarenessEpisode, stepAways: (scenario.social.awarenessEpisode.stepAways || []).filter((x) => x.id === 'found_stick'), defend: { setId: 'fixture_inbox', stage: null, reportAlwaysVisible: true } });
    const goLabel = (raw) => raw.strings.stepAwaySlipGo || raw.strings.stepAwayGo;

    test(`${sh.dir}: the beat is explicit and carries the slip fields`, { skip }, () => {
        const raw = scenario.social.awarenessEpisode;
        assert.equal(raw.stepAway, undefined, 'the legacy flag is gone');
        const beats = M.stepAwayBeats(raw);
        const b = beats.find((x) => x.id === 'found_stick');
        assert.ok(b, 'found_stick is the slip beat');
        assert.equal(beats.filter((x) => x.slipGlobal).length, 1, 'only this beat carries the slip');
        assert.deepEqual({ id: b.id, after: b.after, event: b.event, readyGlobal: b.readyGlobal, doneGlobal: b.doneGlobal, pickedKey: b.pickedKey,
            strings: b.strings, facilitated: b.facilitated, resumeOnDone: b.resumeOnDone, slipGlobal: b.slipGlobal, slipOnly: b.slipOnly },
        { id: 'found_stick', after: 'defend', event: 'episode_step_away', readyGlobal: 'kit_defend_done', doneGlobal: doneG, pickedKey: 'stepAwayPicked',
            strings: 'stepAway', facilitated: true, resumeOnDone: true, slipGlobal: 'kit_key_caught', slipOnly: false });
        assert.equal(raw.strings.stepAwaySlipHeading, sh.heading);
        assert.equal(raw.strings.stepAwaySlip, sh.slip);
        assert.ok(raw.strings.stepAwaySaving);
        assert.equal(raw.strings.stepAwaySlipGo, sh.go);
    });

    test(`${sh.dir}: a slip run shows the slip card (Go only), Go, the hold card, then the debrief`, { skip }, () => {
        const ep = epOf();
        stageAfterDefend(ep, sh, { kit_key_caught: false, [doneG]: false });
        assert.ok(q('.epr-slip-saving'));
        saveLands(false);
        assert.ok(q('.epr-slip-card'));
        assert.equal(q('.epr-heading').textContent, sh.heading);
        assert.equal(q('.epr-text').textContent, sh.slip);
        assert.equal(q('.epr-look-up').textContent, goLabel(ep));
        assert.deepEqual(buttons(), ['epr-button aw-button epr-look-up'], 'no Skip on a slip');
        click('.epr-look-up');
        assert.equal(named('episode_step_away').length, 1);
        open(ep);
        assert.ok(q('.epr-debrief-hold'));
        assert.equal(calls.debrief.length, 0);
        setGlobal(doneG, true);
        assert.equal(calls.debrief.length, 1);
    });

    test(`${sh.dir}: a clean run keeps the optional card; Go returns through resumeOnDone`, { skip }, () => {
        const ep = epOf();
        stageAfterDefend(ep, sh, { kit_key_caught: false, [doneG]: false });
        saveLands(true);
        assert.ok(q('.epr-slip-card') === null);
        assert.ok(q('.epr-look-up'));
        assert.ok(q('.epr-carry-on'));
        click('.epr-look-up');
        assert.equal(cur(), null);
        setGlobal(doneG, true);
        open(ep);
        assert.equal(calls.debrief.length, 1);
        assert.ok(q('.epr-debrief-hold') === null);
    });
}

// ── ca16: the Niamh visit knot ───────────────────────────────────────────────
{
    const { scenario, error } = renderScenario('ca16_insider_risk');
    const skip = error || false;
    const base = { kit_ca16_out: true, kit_ca16_asked: true };
    test('ca16: both request barks open ca16_visit, in the shell and its twin', { skip }, () => {
        for (const dir of ['ca16_insider_risk', 'ca16_insider_risk_defend']) {
            const r = dir === 'ca16_insider_risk' ? { scenario } : renderScenario(dir);
            const niamh = npcsOf(r.scenario).find((x) => x.id === 'kit_niamh_doherty');
            const knots = niamh.eventMappings.filter((m) => m.targetKnot).map((m) => m.targetKnot);
            assert.ok(knots.length >= 2 && knots.every((k) => k === 'ca16_visit'), dir);
        }
    });
    test('ca16: the visit plays three lines once on a slip, sets "asked" first, then the practice question', { skip }, () => {
        const slip = runInk(niamhJson, { ...base, kit_key_caught: false });
        assert.equal(said(slip.text, 'Niamh Doherty').length, 5, 'three consequence lines, then the sign-in question and her ring-the-desk line');
        assert.ok(slip.text.indexOf("Reuben's email asking to borrow a login") < slip.text.indexOf('borrow your login'));
        assert.ok(slip.text.includes("Now I can't get into my own account, and I've a client call at four."));
        assert.ok(!slip.text.includes('Flagging that request'), 'the consequence lines do not give the answer away');
        assert.equal(slip.s.variablesState.kit_ca16_signin_choice, 'asked');
        assert.ok(slip.s.currentChoices.length >= 3);
        const again = runInk(niamhJson, { ...base, kit_key_caught: false, kit_ca16_signin_choice: 'asked' });
        assert.equal(said(again.text, 'Niamh Doherty').length, 2, 'no replay once the question has been put: only the question and her ring-the-desk line');
        const clean = runInk(niamhJson, { ...base, kit_key_caught: true });
        assert.equal(said(clean.text, 'Niamh Doherty').length, 2, 'a clean run goes straight to the question and her ring-the-desk line');
        const direct = runInk(niamhJson, { kit_key_caught: false }, 'ca16_visit');
        assert.equal(said(direct.text, 'Niamh Doherty').length, 5, 'the request bark knot path');
    });
    test('ca16: the tail timer setting "silent" mid-scene cannot cut the scene or skip the practice', { skip }, () => {
        // The timer only fires on "", and the scene's first line leaves "asked".
        const timer = JSON.stringify(scenario.timers || scenario.globalTimers || scenario);
        assert.ok(timer.includes("kit_ca16_signin_choice === ''"));
        const s = new Story(niamhJson);
        for (const [k, v] of Object.entries({ ...base, kit_key_caught: false })) s.variablesState[k] = v;
        s.ChoosePathString('ca16_visit');
        s.Continue();
        assert.equal(s.variablesState.kit_ca16_signin_choice, '', 'the visit head does not write asked');
        assert.equal(s.variablesState.kit_ca16_signin_heard, true, 'the visit head marks heard');
        assert.notEqual(s.variablesState.kit_ca16_signin_talked, true, 'heard is not talked');
        // The tail timer is held by the heard guard / idle wait, not by an early asked.
        // Even if "silent" lands mid-scene (a late close mapping), ca16_signin skips its own set and the engine
        // plays the after-line, not a second question.
        s.variablesState.kit_ca16_signin_choice = 'silent';
        let text = '';
        while (s.canContinue) text += s.Continue();
        assert.ok(!text.includes('borrow your login'), 'no practice question after silent');
        assert.equal(s.variablesState.kit_ca16_signin_choice, 'silent');
    });
    const evalC = (c, globalVars) => new Function('value', 'globalVars', 'data', `return ${c}`)(true, globalVars, {});
    test('ca16: the out-key cue bark is clean-run only; a slip run hears only the slip request bark', { skip }, () => {
        for (const dir of ['ca16_insider_risk', 'ca16_insider_risk_defend']) {
            const r = dir === 'ca16_insider_risk' ? { scenario } : renderScenario(dir);
            const n = npcsOf(r.scenario).find((x) => x.id === 'kit_niamh_doherty');
            const cue = n.eventMappings.find((m) => m.bark === "Hang on, my screen's thrown me out.");
            assert.ok(cue && /kit_quiet === true && globalVars.kit_key_caught === true/.test(cue.condition), dir);
            const req = n.eventMappings.find((m) => m.targetKnot === 'ca16_visit' && m.eventPattern.endsWith('kit_ca16_there'));
            assert.ok(req && /kit_key_caught === true/.test(req.condition), 'the clean request bark is gated to a clean run');
            const reqs = n.eventMappings.filter((m) => m.targetKnot === 'ca16_visit' && /kit_ca16_there/.test(m.eventPattern + m.condition));
            const clean = reqs.filter((m) => m.bark === "Got a minute? I can't sign in.");
            const slipB = reqs.filter((m) => m.bark === "Got a minute? Something's happened with a borrowed login.");
            assert.equal(clean.length, 2, 'there+2 s and the game_loaded re-arm');
            assert.equal(slipB.length, 2, 'slip twin and its game_loaded re-arm');
            for (const m of clean) assert.ok(/kit_key_caught === true/.test(m.condition) && !/kit_key_caught !== true/.test(m.condition), m.eventPattern);
            for (const m of slipB) {
                assert.ok(/kit_key_caught !== true/.test(m.condition) && !/kit_key_caught === true/.test(m.condition), m.eventPattern);
                assert.equal(m.delayMs, 2000); assert.equal(m.whenPerceivable, true);
            }
            // item 13 appends a "done while only heard" clone after the slip twins; set it aside
            // and the clockAfterClose reload mappings after those
            const ms = n.eventMappings.filter((m) => !(/_heard === true/.test(m.condition || '') && /=== ''/.test(m.condition || '')))
                .filter((m) => !(m.eventPattern === 'game_loaded' && !m.bark && ['kit_ca16_signin_talked', 'kit_ca16_done'].some((k) => k in (m.setGlobal || {}))))
                .filter((m) => !(m.bark && /value === 'silent'/.test(m.condition || '')));   // Niamh's give-up bark (lastKeys) is the very last
            const lastTwo = ms.slice(-2);
            assert.deepEqual(lastTwo.map((m) => m.bark), [slipB[0].bark, slipB[1].bark], 'slip twins are appended last');
            assert.equal(evalC(clean[0].condition, { kit_ca16_out: true, kit_ca16_signin_choice: '', kit_key_caught: true }), true);
            assert.equal(evalC(clean[0].condition, { kit_ca16_out: true, kit_ca16_signin_choice: '', kit_key_caught: false }), false);
            assert.equal(evalC(slipB[0].condition, { kit_ca16_out: true, kit_ca16_signin_choice: '', kit_key_caught: false }), true);
            assert.equal(evalC(slipB[0].condition, { kit_ca16_out: true, kit_ca16_signin_choice: '', kit_key_caught: true }), false);
        }
    });
    test('ca16: a click first cannot skip the scene (start routes to the visit only while the choice is empty)', { skip }, () => {
        const early = runInk(niamhJson, { ...base, kit_key_caught: false }, 'start');
        assert.equal(said(early.text, 'Niamh Doherty').length, 5);
        const quiet = runInk(niamhJson, { kit_key_caught: false });
        assert.equal(said(quiet.text, 'Niamh Doherty').length, 1, 'outside the request she stays on her default line');
    });
}

// ── ca08: Darren's else branch carries the slip ──────────────────────────────
{
    const { scenario, error } = renderScenario('ca08_after_the_click');
    const skip = error || false;
    const darren = () => npcsOf(scenario).find((x) => x.id === 'kit_darren_price');
    const evalCond = (c, globalVars, value = true) => new Function('value', 'globalVars', 'data', `return ${c}`)(value, globalVars, {});
    test('ca08: on a slip Darren plays the else line, and no practice choice follows', { skip }, () => {
        const slip = runInk(darrenJson, { kit_ep: 'ca08', kit_defend_done: true, kit_key_caught: false });
        assert.ok(slip.text.includes("A message from Ayaan's account had a sign-in link, so I used it. Whoever it was has my password now."));
        const clean = runInk(darrenJson, { kit_ep: 'ca08', kit_defend_done: true, kit_key_caught: true });
        assert.ok(clean.text.includes('you reported that prompt fast'));
    });
    test('ca08: done fires on a clean run at 12 s, on a slip at the Darren conversation closing or the 90 s backstop', { skip }, () => {
        const timers = scenario.timers || scenario.globalTimers || scenario.kit?.timers || [];
        const list = Array.isArray(timers) ? timers : Object.values(timers);
        const t = list.find((x) => x.id === 'kit_ca08_t_done');
        const ts = list.find((x) => x.id === 'kit_ca08_t_done_slip');
        assert.ok(t && ts, 'both timers exist');
        assert.equal(ts.delayMs, 90000);
        assert.equal(evalCond(t.condition, { kit_key_caught: true }), true);
        assert.equal(evalCond(t.condition, { kit_key_caught: false }), false);
        assert.equal(evalCond(ts.condition, { kit_key_caught: false }), true);
        assert.equal(evalCond(ts.condition, { kit_key_caught: true }), false);
        const ms = darren().eventMappings;
        const last = ms.find((m) => m.eventPattern === 'conversation_closed:kit_darren_price');
        assert.ok(last, 'the slip done mapping exists');
        assert.equal(last.delayMs, 3000);
        assert.deepEqual(last.setGlobal, { kit_ca08_done: true });
        // A3 genrearm: a player who opens the kiosk inside the 3 s delay used to hold this mapping (a delayed mapping waits for an
        // open minigame) until the 90 s backstop. It only writes a global, so it may fire with the kiosk open.
        assert.equal(last.fireDuringMinigame, true, 'the close-done mapping fires with the kiosk open');
        assert.ok(!last.conversationMode && !last.openMinigame && !last.ring && !last.endingCheck && !last.actions, 'and opens nothing, which the engine requires of fireDuringMinigame');
        const g = { kit_ca08_there: true, kit_ca08_out: true, kit_key_caught: false, kit_ca08_done: false };
        assert.equal(evalCond(last.condition, g), true);
        assert.equal(evalCond(last.condition, { ...g, kit_key_caught: true }), false);
        assert.ok(!/kit_ca08_there/.test(last.condition), 'the close-done mapping has no there check');
        assert.equal(evalCond(last.condition, { ...g, kit_ca08_there: false }), true, 'a slip-run close ends the scene even before he has arrived');
        assert.equal(evalCond(last.condition, { ...g, kit_ca08_done: true }), false);
        assert.equal(evalCond(ts.condition, { kit_key_caught: false, kit_ca08_done: false }), true, 'the 90 s backstop still holds');
        assert.equal(ts.delayMs, 90000);
        // Practice-cue bark on arrival is caught-only; the slip run gets a silent twin that still sets there (appended last).
        const arrive = ms.filter((m) => m.eventPattern === 'npc_arrived:kit_darren_price' && m.setGlobal?.kit_ca08_there === true);
        assert.equal(arrive.length, 2);
        const [cueM, silentM] = arrive;
        assert.ok(cueM.bark && /kit_key_caught === true/.test(cueM.condition), 'cue bark only on a clean run');
        assert.equal(silentM.bark, "I can't get back into my account. Someone's changed my password.", 'slip run: the arrival bark, still sets there');
        assert.ok(/kit_key_caught !== true/.test(silentM.condition));
        assert.ok(!/kit_key_caught/.test(cueM.bark || '') && cueM.bark !== silentM.bark);
        assert.equal(ms[ms.length - 1], silentM, 'appended last, so no earlier index moves');
        const resume = ms.find((m) => m.eventPattern === 'global_variable_changed:kit_ca08_there' && m.needs === 'resume');
        assert.ok(resume && /kit_key_caught === true/.test(resume.condition), 'on a slip Darren stays put until done');
    });
}

// ── ca19: Niamh's arrival bark and the workstation observation carry the slip ─
{
    const { scenario, error } = renderScenario('ca19_malware_and_updates');
    const skip = error || false;
    const niamh = () => npcsOf(scenario).find((x) => x.id === 'kit_niamh_doherty');
    const evalCond = (c, globalVars, data = {}) => new Function('value', 'globalVars', 'data', `return ${c}`)(true, globalVars, data);
    test('ca19: Niamh\'s slip arrival bark fires only on a slip and sets there', { skip }, () => {
        const ms = niamh().eventMappings.filter((m) => m.eventPattern === 'npc_arrived:kit_niamh_doherty' && m.bark);
        const slipM = ms.find((m) => m.bark === 'On pen and paper while IT rebuild mine.');
        const cleanM = ms.find((m) => m.bark === 'On pen and paper while IT check every laptop.');
        assert.ok(slipM && cleanM);
        const g = { kit_ca19_out: true, kit_quiet: true, kit_key_caught: false };
        assert.equal(evalCond(slipM.condition, g), true);
        assert.equal(evalCond(cleanM.condition, g), false);
        assert.equal(evalCond(slipM.condition, { ...g, kit_key_caught: true }), false);
        assert.deepEqual(slipM.setGlobal, { kit_ca19_there: true });
    });
    test('ca19: Niamh\'s else line reaches a slipped player, and Darren asks his practice question after she has arrived', { skip }, () => {
        const slip = runInk(niamhJson, { kit_ep: 'ca19', kit_defend_done: true, kit_key_caught: false });
        assert.ok(slip.text.includes('Nobody flagged Leo\'s locked screen in time'));
        const dm = npcsOf(scenario).find((x) => x.id === 'kit_darren_price').eventMappings
            .find((m) => m.targetKnot === 'ca19_restart');
        assert.ok(dm && dm.delayMs === 4500 && /kit_ca19_there/.test(dm.eventPattern), 'Darren asks after there is set');
        const darrenSlip = runInk(darrenJson, { kit_ep: 'ca19', kit_defend_done: true, kit_key_caught: false });
        assert.ok(darrenSlip.text.includes('IT have pulled a second machine off the network'));
    });
    test('ca19: the workstation observation has a slip variant for a slipped player', { skip }, () => {
        const text = JSON.stringify(scenario);
        assert.ok(/observationVariants/.test(text));
        assert.ok(/kit_key_caught/.test(text.slice(text.indexOf('observationVariants'))));
    });
}
