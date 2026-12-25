// A3: ca07_voice_ceo and ca13_ai_assistant slip scenes. The real rendered shells' episode config, Graham's mappings and the shared
// graham_whitfield_ambient ink, driven through the A1 harness (copied from ca10-ca05-slip-routes.test.mjs).
// Run with: node test/js/ca07-ca13-slip-routes.test.mjs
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
    { dir: 'ca07_voice_ceo', n: '07', heading: "A call at Graham's desk", go: 'Listen in', hold: true,
      slip: "The payment request got past the inbox, and the same voice is now on the line at Graham's desk. Go and listen in. Your place is saved.",
      saving: 'Saving your result. The call opens in a moment.', goLabel: 'Listen in on the call' },
    { dir: 'ca13_ai_assistant', n: '13', heading: "Something's gone out of the office", go: 'Go into the office', hold: false,
      slip: "The assistant acted on that invoice, and Graham's waiting for you at his desk. Go and see what it did. Your place is saved.",
      saving: 'Saving your result. The office opens in a moment.', goLabel: 'Go into the office' }
];
const inkRoot = join(here, '../../scenarios/_office_kit/ink');
const { Story } = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const grahamJson = readFileSync(join(inkRoot, 'graham_whitfield_ambient.json'), 'utf8').replace(/^﻿/, '');

const setGlobal = (name, value) => {
    window.gameState.globalVariables[name] = value;
    window.eventDispatcher.emit(`global_variable_changed:${name}`, { name, value });
};
const saveLands = (caught) => { window.gameState.globalVariables.kit_key_caught = caught; setReady(); };
const buttons = () => [...cur().container.querySelectorAll('.epr-body button')].map((b) => b.className);
const fires = (x, g, v = true) => new Function('value', 'globalVars', `return ${x.condition}`)(v, g);
const runInk = (vars, start = 'start') => {
    const s = new Story(grahamJson);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(start);
    let text = '';
    while (s.canContinue) text += s.Continue();
    return { s, text, lines: text.split('\n').filter((l) => l.startsWith('Graham Whitfield:')) };
};

for (const sh of SHELLS) {
    const { scenario, error } = renderScenario(sh.dir);
    const skip = error || false;
    const doneG = `kit_ca${sh.n}_done`;
    const epOf = () => ({ ...scenario.social.awarenessEpisode, defend: { setId: 'fixture_inbox', stage: null, reportAlwaysVisible: true } });
    const graham = () => npcsOf(scenario).find((x) => x.id === 'kit_graham_whitfield');

    test(`${sh.dir}: the beat is explicit and carries slipGlobal; the slip strings are word for word`, { skip }, () => {
        const raw = scenario.social.awarenessEpisode;
        assert.equal(raw.stepAway, undefined, 'the legacy flag is gone');
        const [b, ...rest] = M.stepAwayBeats(raw);
        assert.equal(rest.length, 0);
        const want = { id: 'found_stick', after: 'defend', event: 'episode_step_away', readyGlobal: 'kit_defend_done', doneGlobal: doneG, pickedKey: 'stepAwayPicked',
            strings: 'stepAway', resumeOnDone: true, slipGlobal: 'kit_key_caught', slipOnly: false, role: 'practice' };
        if (sh.hold) Object.assign(want, { holdDebrief: true, outcomeGlobal: 'kit_ca07_moved' });
        else want.facilitated = true;
        assert.deepEqual(Object.fromEntries(Object.keys(want).map((k) => [k, b[k]])), want);
        assert.equal(raw.strings.stepAwaySlipHeading, sh.heading);
        assert.equal(raw.strings.stepAwaySlip, sh.slip);
        assert.equal(raw.strings.stepAwaySlipGo, sh.go);
        assert.equal(raw.strings.stepAwaySaving, sh.saving);
        assert.equal(raw.strings.stepAwayGo, sh.goLabel, 'the shell keeps its own Go label');
    });

    test(`${sh.dir}: a slip run shows the slip card (Go only), Go, the hold card, then the debrief`, { skip }, () => {
        const ep = epOf();
        playDefend(ep, { kit_key_caught: false, [doneG]: false });
        assert.ok(q('.epr-slip-saving'));
        assert.deepEqual(buttons(), []);
        saveLands(false);
        assert.ok(q('.epr-slip-card'));
        assert.equal(q('.epr-heading').textContent, sh.heading);
        assert.equal(q('.epr-text').textContent, sh.slip);
        assert.equal(q('.epr-look-up').textContent, sh.go);
        assert.deepEqual(buttons(), ['epr-button aw-button epr-look-up'], 'no Skip on a slip');
        click('.epr-look-up');
        assert.equal(stored(ep.id).stepAwayPickedVia, 'lookup');
        assert.equal(named('episode_step_away').length, 1);
        open(ep);
        assert.ok(q('.epr-debrief-hold'), 'held behind the scene');
        assert.equal(calls.debrief.length, 0);
        if (sh.hold) {
            // holdDebrief: the hold card always offers a way out, and it ends the call
            const out = q('.epr-carry-on');
            assert.ok(out, "\"I'm done out there\" is still offered");
        }
        setGlobal(doneG, true);
        assert.equal(calls.debrief.length, 1, 'the debrief opens once the scene is done');
    });

    if (sh.hold) {
        test(`${sh.dir}: "I'm done out there" ends the hold and writes done`, { skip }, () => {
            const ep = epOf();
            playDefend(ep, { kit_key_caught: false, [doneG]: false });
            saveLands(false);
            click('.epr-look-up');
            open(ep);
            click('.epr-carry-on');
            assert.equal(window.gameState.globalVariables[doneG], true);
        });
    }

    test(`${sh.dir}: a clean run (key message caught) shows no slip strings; Go returns through resumeOnDone`, { skip }, () => {
        const ep = epOf();
        playDefend(ep, { kit_key_caught: false, [doneG]: false });
        saveLands(true);
        assert.ok(q('.epr-slip-card') === null);
        assert.ok(!q('.epr-text')?.textContent.includes(sh.slip), 'no slip copy');
        assert.ok(q('.epr-look-up'));
        assert.ok(q('.epr-carry-on'), 'Skip is still offered');
        click('.epr-look-up');
        assert.equal(stored(ep.id).stepAwayPickedVia, 'lookup');
        setGlobal(doneG, true);
        open(ep);
        if (sh.hold) setGlobal('kit_ca07_moved', true);
        assert.equal(calls.debrief.length >= 1, true, 'back to the debrief');
    });
}

// ── ca07 timers and mappings ─────────────────────────────────────────────────
{
    const { scenario, error } = renderScenario('ca07_voice_ceo');
    const skip = error || false;
    const list = () => npcsOf(scenario).find((x) => x.id === 'kit_graham_whitfield').eventMappings;
    const tmrs = () => { const t = []; const w = (o) => { if (Array.isArray(o)) o.forEach(w); else if (o && typeof o === 'object') { if (typeof o.id === 'string' && o.startOnGlobal) t.push(o); Object.values(o).forEach(w); } }; w(scenario); return t; };
    test('ca07: the 85 s done backstop leaves 60 s after out, has an idle cap, and ca07 gets no new mapping or key', { skip }, () => {
        const done = tmrs().find((t) => t.id === 'kit_ca07_t_done');
        assert.ok(done, 'done backstop present');
        assert.deepEqual([done.delayMs, done.idleForMs, done.idleMaxWaitMs], [85000, 45000, 45000], 'generated delay, idle and cap');
        assert.equal(done.startOnGlobal, 'kit_ca07_asked', 'counts from asked, which is never before out');
        assert.ok(done.delayMs >= 60000, 'at least 60 s after out');
        const keys = list().filter((m) => m.bark).map((m) => m.bark);
        assert.ok(!keys.some((b) => /already sent something out/.test(b)), 'the ca13 slip bark is not in ca07');
        const last = list()[list().length - 1];
        assert.ok(/ca07/.test(`${last.eventPattern} ${last.condition}`), 'the last mapping is still ca07 own');
    });
    test("ca07: Graham's out-key call bark stays ungated (it is the call scene itself)", { skip }, () => {
        const outBark = list().find((m) => m.bark === "Ravinder's on the line, from his mobile." && m.eventPattern === 'global_variable_changed:kit_ca07_out');
        assert.ok(outBark, 'present');
        assert.ok(!/kit_key_caught/.test(outBark.condition), 'no caught clause');
    });
}

// ── ca13 mappings, timers, PC text ───────────────────────────────────────────
{
    const { scenario, error } = renderScenario('ca13_ai_assistant');
    const skip = error || false;
    const list = () => npcsOf(scenario).find((x) => x.id === 'kit_graham_whitfield').eventMappings;
    const allTimers = () => { const t = []; const w = (o) => { if (Array.isArray(o)) o.forEach(w); else if (o && typeof o === 'object') { if (typeof o.id === 'string' && o.startOnGlobal) t.push(o); Object.values(o).forEach(w); } }; w(scenario); return t; };
    const SLIP_BARK = "Come over here. The assistant's already sent something out.";
    const live = { kit_ca13_there: true, kit_ca13_out: true, kit_quiet: true, kit_ca13_send_choice: '', kit_ca13_done: false };

    test("ca13: Graham's slip bark and its reload copy come just before the done-after-X-close mapping, slip-only, and open the visit knot", { skip }, () => {
        const l = list();
        const [live1, reload] = l.slice(-3, -1);   // the done-after-X-close mapping is the last one
        assert.deepEqual([live1.eventPattern, reload.eventPattern], ['global_variable_changed:kit_ca13_there', 'game_loaded']);
        for (const m of [live1, reload]) {
            assert.equal(m.bark, SLIP_BARK);
            assert.equal(m.targetKnot, 'ca13_visit');
            assert.equal(m.onceOnly, true);
            assert.equal(m.delayMs, 5500);
            assert.equal(m.whenPerceivable, true);
        }
        assert.equal(live1.setGlobal.kit_ca13_called, true);
        const g = { ...live, kit_ca13_asked: true };
        assert.equal(fires(live1, { ...g, kit_key_caught: false }), true);
        assert.equal(fires(live1, { ...g, kit_key_caught: true }), false);
        assert.equal(fires(reload, { ...g, kit_key_caught: false }), true);
        assert.equal(fires(reload, { ...g, kit_key_caught: false, kit_ca13_called: true }), false, 'no replay after the live bark');
        assert.equal(fires(reload, { ...g, kit_key_caught: false, kit_ca13_send_choice: 'asked' }), false, 'not mid-chat');
        assert.equal(fires(reload, { ...g, kit_key_caught: false, kit_ca13_send_talked: true }), false, 'not after X');
        assert.equal(fires(reload, { ...g, kit_key_caught: false, kit_ca13_done: true }), false, 'not after done');
    });

    test('ca13: the out bark and the practice ask are clean-run only, so a slip hears nothing over the slip bark', { skip }, () => {
        const l = list();
        const out = l.find((m) => m.bark === "Assistant's done the inbox for me. Lovely, saves me reading.");
        assert.ok(out && /kit_key_caught === true/.test(out.condition));
        assert.equal(fires(out, { kit_ca13_out: true, kit_quiet: true, kit_key_caught: false }), false);
        assert.equal(fires(out, { kit_ca13_out: true, kit_quiet: true, kit_key_caught: true }), true);
        const asks = l.filter((m) => m.bark && /The assistant has drafted a reply/.test(m.bark));
        assert.equal(asks.length, 2, 'the live ask and its reload copy');
        for (const a of asks) {
            assert.ok(/kit_key_caught === true/.test(a.condition), a.eventPattern);
            assert.equal(a.targetKnot, 'ca13_visit', 'a clean click passes the visit knot, which stays silent');
        }
        // slip-run bark order on `there`: only the slip bark speaks (the out bark and the ask are silent)
        const speaks = l.filter((m) => m.bark && m.eventPattern === 'global_variable_changed:kit_ca13_there' && fires(m, { ...live, kit_key_caught: false }));
        assert.deepEqual(speaks.map((m) => m.bark), [SLIP_BARK]);
        const onOut = l.filter((m) => m.bark && m.eventPattern === 'global_variable_changed:kit_ca13_out' && fires(m, { ...live, kit_key_caught: false }));
        assert.deepEqual(onOut, [], 'the out bark is silent on a slip');
    });

    test('ca13: the 45 s tail is clean-only, a 75 s slip tail takes the slip run, and done leaves 60 s after out', { skip }, () => {
        const t = allTimers();
        const tail = t.find((x) => x.id === 'kit_ca13_t_tail'), slipTail = t.find((x) => x.id === 'kit_ca13_t_tail_slip');
        const ev = (x, g) => new Function('globalVars', `return ${x.condition}`)(g);
        assert.equal(ev(tail, { kit_ca13_send_choice: '', kit_key_caught: false }), false);
        assert.equal(ev(tail, { kit_ca13_send_choice: '', kit_key_caught: true }), true);
        assert.ok(slipTail && slipTail.delayMs === 75000 && slipTail.idleForMs === 75000 && slipTail.startOnGlobal === 'kit_ca13_asked');
        assert.equal(ev(slipTail, { kit_ca13_send_choice: '', kit_key_caught: false }), true);
        assert.equal(ev(slipTail, { kit_ca13_send_choice: '', kit_key_caught: true }), false);
        assert.equal(slipTail.setGlobal.kit_ca13_send_choice, 'silent');
        const done = t.find((x) => x.id === 'kit_ca13_t_done'), late = t.find((x) => x.id === 'kit_ca13_t_done_late');
        assert.deepEqual([done.delayMs, done.idleForMs, done.idleMaxWaitMs], [85000, 75000, 75000], 'done: delay, idle, cap');
        assert.ok(late, 'done_late present');
        assert.deepEqual([late.delayMs, late.idleForMs, late.idleMaxWaitMs], [300000, 75000, 30000], 'done_late: delay, idle, cap');
        assert.ok(done.delayMs >= 60000, 'done leaves at least 60 s after asked, which is ~7 s after out');
    });

    test("ca13: Graham's PC reads the sent-items text on a slip only, after the moved and ring variants", { skip }, () => {
        const find = (o) => { if (Array.isArray(o)) { for (const x of o) { const r = find(x); if (r) return r; } } else if (o && typeof o === 'object') { if (o.id === 'kit_ca13_pc') return o; for (const v of Object.values(o)) { const r = find(v); if (r) return r; } } return null; };
        const pc = find(scenario);
        const vars = pc.requiresItemHintVariants;
        const first = (g) => vars.find((v) => new Function('globalVars', `return ${v.condition}`)(g))?.value;
        const SENT = first({ kit_ca13_out: true, kit_key_caught: false });
        assert.match(SENT, /Pennine Oat Mills need the customer list/, 'the slip keeps the Pennine draft text');
        assert.match(SENT, /address Brightwell has not used before/, 'and its unused-address clue');
        assert.match(SENT, /waiting for Graham to press Send/, 'the Pennine reply is still a draft on a slip');
        assert.match(SENT, /Sent items: an email with the site contact list went to another outside address a few minutes ago/, 'and adds the sent-items text for the list that went out');
        assert.match(first({ kit_ca13_out: true, kit_key_caught: true }), /waiting for Graham to press Send/, 'the clean run keeps today\'s text');
        assert.match(first({ kit_ca13_out: true, kit_key_caught: false, kit_ca13_moved: true }), /direct line/, 'moved wins');
        assert.match(first({ kit_ca13_out: true, kit_key_caught: false, kit_ca13_send_choice: 'ring' }), /reported to Gwen/, 'ring wins');
    });

    test('ca13: the visit knot plays on a slip when the choice is empty, never on a clean run, and ends in the practice question', { skip }, () => {
        const base = { kit_ca13_out: true, kit_ca13_asked: true };
        const slip = runInk({ ...base, kit_key_caught: false });
        assert.equal(slip.lines.length, 3, 'two consequence lines, then the question');
        assert.match(slip.lines[0], /hidden in it/);
        assert.match(slip.lines[2], /Just send it\?/);
        assert.ok(slip.s.currentChoices.length >= 3);
        assert.equal(slip.s.variablesState.kit_ca13_send_choice, 'asked');
        const again = runInk({ ...base, kit_key_caught: false, kit_ca13_send_choice: 'asked' });
        assert.equal(again.lines.length, 1, 'no replay once asked');
        // Entering the visit knot afresh with an empty choice would replay it, but the live reopen never does that:
        // an X-close at the question saves the story at its choices, and person-chat resumes there (see the
        // "real reopen path" test below). The ink guard is only the backstop for a story that restarts at start.
        const fresh = runInk({ ...base, kit_key_caught: false, kit_ca13_send_choice: '' });
        assert.equal(fresh.lines.length, 3, 'a fresh entry with an empty choice plays the visit (not the live reopen)');
        const clean = runInk({ ...base, kit_key_caught: true });
        assert.equal(clean.lines.length, 1);
        assert.ok(clean.s.currentChoices.length >= 3);
        // a stale click on the slip bark after done does not replay the scene (a bark's knot sticks)
        const stale = runInk({ ...base, kit_key_caught: false, kit_ca13_done: true }, 'ca13_visit');
        assert.ok(!stale.text.includes('hidden in it'));
        // the ca07 call is untouched by the ca13 change
        const call = runInk({ kit_ca07_out: true, kit_ca07_asked: true, kit_key_caught: false });
        assert.match(call.text, /Ashcarr Haulage/);
        assert.ok(!call.text.includes('hidden in it'));
    });

    test('ca13: neither tail timer can write "silent" once the scene has marked the question asked; X-close writes "" and sets talked', { skip }, () => {
        const s = new Story(grahamJson);
        s.variablesState.kit_ca13_out = true; s.variablesState.kit_ca13_asked = true; s.variablesState.kit_key_caught = false;
        s.ChoosePathString('ca13_visit');
        s.Continue();
        assert.equal(s.variablesState.kit_ca13_send_choice, '', 'the visit head no longer writes asked');
        assert.equal(s.variablesState.kit_ca13_send_heard, true);
        assert.notEqual(s.variablesState.kit_ca13_send_talked, true, 'the visit head never sets talked');
        const g = { kit_ca13_send_choice: 'asked', kit_key_caught: false };
        for (const id of ['kit_ca13_t_tail', 'kit_ca13_t_tail_slip']) {
            const t = allTimers().find((x) => x.id === id);
            assert.equal(new Function('globalVars', `return ${t.condition}`)({ ...g }), false, `${id} cannot fire mid-scene`);
            assert.equal(new Function('globalVars', `return ${t.condition}`)({ ...g, kit_key_caught: true }), false);
        }
        let text = '';
        while (s.canContinue) text += s.Continue();
        assert.ok(s.currentChoices.length >= 3, 'the practice choices still show');
        // X-close: the close mapping empties an "asked" choice and records talked
        const close = list().find((m) => m.eventPattern === 'conversation_closed:kit_graham_whitfield' && m.setGlobal?.kit_ca13_send_choice === '');
        assert.ok(close, 'X-close mapping');
        assert.equal(close.setGlobal.kit_ca13_send_talked, true);
        assert.equal(fires(close, { kit_ca13_send_choice: 'asked', kit_ca13_out: true }), true);
    });

    // The live reopen: an X-close at the question saves the story at its choices; person-chat resumes the saved story and
    // refreshes the choices with refreshReopenedChoices (person-chat-reopen.js): dry runs of the knot that owns them,
    // ca13_send, not ca13_visit. So the visit lines are not replayed and the player lands on the question. This test
    // drives inkjs directly with ChoosePathString, which is what the helper's dry run does.
    test('ca13: real reopen path: after an X-close the saved story resumes at the question, the visit lines do not replay', { skip }, () => {
        const s = new Story(grahamJson);
        for (const [k, v] of Object.entries({ kit_ca13_out: true, kit_ca13_asked: true, kit_key_caught: false })) s.variablesState[k] = v;
        s.ChoosePathString('ca13_visit');
        let first = '';
        while (s.canContinue) first += s.Continue();
        assert.match(first, /hidden in it/, 'first visit plays the two lines');
        assert.ok(s.currentChoices.length >= 3);
        const saved = s.state.toJson();
        // X-close mapping: the choice goes back to "" and talked is set (the saved story is untouched)
        const r = new Story(grahamJson);
        r.state.LoadJson(saved);
        r.variablesState.kit_ca13_send_choice = '';
        const sourcePath = r.currentChoices[0].sourcePath;
        const knot = sourcePath.split('.')[0];
        assert.equal(knot, 'ca13_send', 'the choices belong to ca13_send, so that is the knot a reopen re-enters');
        r.ChoosePathString(knot);
        let again = '';
        while (r.canContinue) again += r.Continue();
        assert.ok(!again.includes('hidden in it'), 'the visit lines are not replayed');
        assert.ok(!again.includes('Agnieszka'), 'nor the second line');
        assert.match(again, /Just send it\?/, 'the question shows again');
        assert.equal(r.variablesState.kit_ca13_send_choice, 'asked', 'and it marks the question asked, so an answer is recorded');
        assert.ok(r.currentChoices.length >= 3);
        r.ChooseChoiceIndex(0);
        while (r.canContinue) r.Continue();
        assert.equal(r.variablesState.kit_ca13_send_choice, 'ring', 'an answer after the reopen is recorded');
    });

    test('ca13: the visit copy no longer gives the practice answer away', { skip }, () => {
        const v = runInk({ kit_ca13_out: true, kit_ca13_asked: true, kit_key_caught: false });
        assert.equal(v.lines[1], "Graham Whitfield: Agnieszka's ringing round the contacts to warn them. #delivery: tired, matter-of-fact".replace(/ #delivery.*$/, ''));
        assert.ok(!/draft against|would have caught/i.test(v.text));
    });
}

// ── X-close then done: "silent" is recorded (ca13 slip, ca07 slip) ─────────────
for (const sh of [
    { dir: 'ca13_ai_assistant', n: '13', choice: 'kit_ca13_send_choice', talked: 'kit_ca13_send_talked', slip: { kit_key_caught: false }, other: { kit_key_caught: true } },
    { dir: 'ca07_voice_ceo', n: '07', choice: 'kit_ca07_call_choice', talked: 'kit_ca07_call_talked', slip: { kit_ca07_vm_trusted: true }, other: { kit_ca07_vm_trusted: false } }
]) {
    const { scenario, error } = renderScenario(sh.dir);
    const skip = error || false;
    const list = () => npcsOf(scenario).find((x) => x.id === 'kit_graham_whitfield').eventMappings;
    // ca13's done-on-empty mapping is gated on "heard" since item 13 (ca07 keeps "talked").
    const gateName = sh.dir.startsWith('ca13') ? sh.talked.replace('_talked', '_heard') : sh.talked;
    const done = () => list().find((m) => m.eventPattern === `global_variable_changed:kit_ca${sh.n}_done` && m.setGlobal?.[sh.choice] === 'silent' && new RegExp(gateName).test(m.condition));
    const base = { [`kit_ca${sh.n}_out`]: true, [sh.choice]: '', [gateName]: true, ...sh.slip };
    test(`${sh.dir}: done writes "silent" for a player who X-closed the question and walked off, and only then`, { skip }, () => {
        const m = done();
        assert.ok(m, 'done-after-X-close mapping present');
        assert.equal(m.onceOnly, true);
        assert.equal(fires(m, base), true, 'X-closed (talked), choice empty, slip: silent');
        assert.equal(fires(m, { ...base, [gateName]: false }), false, 'never talked: left to the plan (stays empty)');
        assert.equal(fires(m, { ...base, [sh.choice]: 'ring' }), false, 'a made choice is never overwritten');
        assert.equal(fires(m, { ...base, [sh.choice]: 'asked' }), false, 'a chat still open keeps the older asked rule');
        assert.equal(fires(m, { ...base, ...sh.other }), false, 'a clean run is untouched');
        assert.equal(fires(m, base, false), false, 'only when done turns true');
        assert.equal(fires(m, { ...base, [`kit_ca${sh.n}_out`]: false }), false, 'only while out');
    });
    test(`${sh.dir}: the done-after-X-close mapping is the last mapping on Graham (new mappings go last)`, { skip }, () => {
        assert.equal(list()[list().length - 1], done());
    });
}

// ── ca07 real reopen path ──────────────────────────────────────────────────────
{
    const { scenario, error } = renderScenario('ca07_voice_ceo');
    const skip = error || false;
    // ca07 has no visit knot: the question is the knot's own text, so a reopen re-enters ca07_call and asks again.
    test('ca07: real reopen path: after an X-close the saved story resumes at the question and an answer is recorded', { skip }, () => {
        const s = new Story(grahamJson);
        for (const [k, v] of Object.entries({ kit_ca07_out: true, kit_ca07_asked: true })) s.variablesState[k] = v;
        s.ChoosePathString('ca07_call');
        let first = '';
        while (s.canContinue) first += s.Continue();
        assert.match(first, /Go ahead\?/, 'the question shows');
        assert.equal(s.variablesState.kit_ca07_call_choice, 'asked');
        assert.ok(s.currentChoices.length >= 3);
        const saved = s.state.toJson();
        // X-close mapping: the choice goes back to "" (the saved story is untouched)
        const close = npcsOf(scenario).find((x) => x.id === 'kit_graham_whitfield').eventMappings.find((m) => m.eventPattern === 'conversation_closed:kit_graham_whitfield' && m.setGlobal?.kit_ca07_call_choice === '');
        assert.ok(close, 'X-close mapping');
        assert.equal(close.setGlobal.kit_ca07_call_talked, true);
        assert.equal(fires(close, { kit_ca07_call_choice: 'asked', kit_ca07_out: true }), true);
        const r = new Story(grahamJson);
        r.state.LoadJson(saved);
        r.variablesState.kit_ca07_call_choice = '';
        const knot = r.currentChoices[0].sourcePath.split('.')[0];
        assert.equal(knot, 'ca07_call', 'the choices belong to ca07_call, so that is the knot a reopen re-enters');
        r.ChoosePathString(knot);
        let again = '';
        while (r.canContinue) again += r.Continue();
        assert.match(again, /Go ahead\?/, 'the question shows again');
        assert.equal(r.variablesState.kit_ca07_call_choice, 'asked', 'and it marks the question asked, so an answer is recorded');
        assert.ok(r.currentChoices.length >= 3);
        r.ChooseChoiceIndex(0);
        while (r.canContinue) r.Continue();
        assert.equal(r.variablesState.kit_ca07_call_choice, 'ringback', 'an answer after the reopen is recorded');
    });
}
