// A3a (CA wide plan): ca10_downloads_and_fake_checks and ca05_signin_pages slip scenes. The real rendered shells' episode config,
// ink and Darren mappings, driven through the A1 harness (copied from episode-slip-beat.test.mjs).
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
    { dir: 'ca10_downloads_and_fake_checks', n: '10', heading: "Something's happened on the floor", go: 'Go and see Darren',
      slip: "IT have just taken a machine off the floor, and Darren's coming over about it. See him before you finish up at the kiosk.", choice: 'kit_ca10_check_choice', check: 'ca10_check' },
    { dir: 'ca05_signin_pages', n: '05', heading: 'Darren needs a word', go: 'Go and see Darren',
      slip: "Darren has a sign-in approval to ask you about. A colleague's account was taken over this week. Hear him out before you finish at the kiosk.", choice: 'kit_ca05_prompt_choice', check: 'ca05_prompt' }
];
const inkRoot = join(here, '../../scenarios/_office_kit/ink');
const { Story } = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const darrenJson = readFileSync(join(inkRoot, 'darren_price_ambient.json'), 'utf8').replace(/^﻿/, '');

const setGlobal = (name, value) => {
    window.gameState.globalVariables[name] = value;
    window.eventDispatcher.emit(`global_variable_changed:${name}`, { name, value });
};
const saveLands = (caught) => { window.gameState.globalVariables.kit_key_caught = caught; setReady(); };
const buttons = () => [...cur().container.querySelectorAll('.epr-body button')].map((b) => b.className);

for (const sh of SHELLS) {
    const { scenario, error } = renderScenario(sh.dir);
    const skip = error || false;
    const doneG = `kit_ca${sh.n}_done`;
    const epOf = () => ({ ...scenario.social.awarenessEpisode, defend: { setId: 'fixture_inbox', stage: null, reportAlwaysVisible: true } });
    const darren = () => npcsOf(scenario).find((x) => x.id === 'kit_darren_price');

    test(`${sh.dir}: the beat is explicit, keeps today's behaviour and carries the slip fields`, { skip }, () => {
        const raw = scenario.social.awarenessEpisode;
        assert.equal(raw.stepAway, undefined, 'the legacy flag is gone');
        const [b, ...rest] = M.stepAwayBeats(raw);
        assert.equal(rest.length, 0);
        assert.deepEqual({ id: b.id, after: b.after, event: b.event, readyGlobal: b.readyGlobal, doneGlobal: b.doneGlobal, pickedKey: b.pickedKey,
            strings: b.strings, facilitated: b.facilitated, resumeOnDone: b.resumeOnDone, slipGlobal: b.slipGlobal, slipOnly: b.slipOnly, role: b.role },
        { id: 'found_stick', after: 'defend', event: 'episode_step_away', readyGlobal: 'kit_defend_done', doneGlobal: doneG, pickedKey: 'stepAwayPicked',
            strings: 'stepAway', facilitated: true, resumeOnDone: true, slipGlobal: 'kit_key_caught', slipOnly: false, role: 'practice' });
        assert.equal(raw.strings.stepAwaySlipHeading, sh.heading);
        assert.equal(raw.strings.stepAwaySlip, sh.slip);
        assert.equal(raw.strings.stepAwaySlipGo, sh.go);
        assert.ok(raw.strings.stepAwayGo, 'the shell keeps its own Go label');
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
        setGlobal(doneG, true);
        assert.equal(calls.debrief.length, 1, 'the debrief opens once the scene is done');
    });

    test(`${sh.dir}: a clean run (key message caught) keeps the optional card; Go returns through resumeOnDone`, { skip }, () => {
        const ep = epOf();
        playDefend(ep, { kit_key_caught: false, [doneG]: false });
        saveLands(true);
        assert.ok(q('.epr-slip-card') === null);
        assert.ok(q('.epr-look-up'));
        assert.equal(sh.n === '10' ? q('.epr-carry-on') : 'n/a', sh.n === '10' ? null : 'n/a', 'ca10: the scene is required, no Skip');
        if (sh.n !== '10') assert.ok(q('.epr-carry-on'), 'Skip is still offered');
        click('.epr-look-up');
        assert.equal(stored(ep.id).stepAwayPickedVia, 'lookup');
        assert.equal(cur(), null);
        setGlobal(doneG, true);
        open(ep);
        assert.equal(calls.debrief.length, 1, 'back to the debrief, no hold');
        assert.ok(q('.epr-debrief-hold') === null);
    });

    test(`${sh.dir}: Darren's walk-over and slip bark are the last mappings, once each, and fire on a slip only`, { skip }, () => {
        // item 13 appends a "done while only heard" clone after these; set it aside
        const list = darren().eventMappings.filter((x) => !(/_heard === true/.test(x.condition || '') && /=== ''/.test(x.condition || '')));
        const m = list[list.length - 3];
        assert.equal(m.eventPattern, `global_variable_changed:kit_ca${sh.n}_out`);
        assert.equal(m.onceOnly, true);
        assert.ok(m.patrolOverride && Number.isFinite(m.patrolOverride.targetTile.x));
        const fires = (x, g, v = true) => new Function('value', 'globalVars', `return ${x.condition}`)(v, g);
        assert.equal(fires(m, { [`kit_ca${sh.n}_out`]: true, kit_key_caught: false }), true);
        assert.equal(fires(m, { [`kit_ca${sh.n}_out`]: true, kit_key_caught: true }), false, 'clean run: Darren stays at his desk');
        const own = list.filter((x) => x.targetKnot);
        assert.ok(own.length >= 4 && own.every((x) => x.targetKnot === `ca${sh.n}_visit`), 'the request barks open the visit knot');
        // slip-only barks: the practice bark and its reload copy fire on a clean run, the slip twins on a slip
        const live = { [`kit_ca${sh.n}_there`]: true, [`kit_ca${sh.n}_out`]: true, [sh.choice]: '', [`kit_ca${sh.n}_done`]: false };
        const barks = own.filter((x) => /^(global_variable_changed|game_loaded)/.test(x.eventPattern));
        const slipBarks = barks.filter((x) => /kit_key_caught !== true/.test(x.condition));
        const cleanBarks = barks.filter((x) => /kit_key_caught === true/.test(x.condition));
        assert.equal(slipBarks.length, 2, 'slip bark and its game_loaded copy');
        assert.equal(cleanBarks.length, 2, 'practice bark and its game_loaded copy keep the clean clause');
        assert.deepEqual(barks.map((x) => x.eventPattern).sort(), ['game_loaded', 'game_loaded', `global_variable_changed:kit_ca${sh.n}_there`, `global_variable_changed:kit_ca${sh.n}_there`]);
        for (const b of slipBarks) {
            assert.equal(b.bark, sh.n === '10' ? 'Got a minute? IT have just taken a machine off the floor.' : "Got a minute? Someone's account got taken over this week.");
            assert.equal(fires(b, { ...live, kit_key_caught: false }), true, 'a slip hears the slip bark');
            assert.equal(fires(b, { ...live, kit_key_caught: true }), false, 'a clean run never does');
        }
        for (const b of cleanBarks) {
            assert.equal(fires(b, { ...live, kit_key_caught: true }), true);
            assert.equal(fires(b, { ...live, kit_key_caught: false }), false, 'a slip never hears the practice bark');
        }
        // a slip hears no practice cue on the out key: every Darren bark on out reads the clean flag
        const onOut = list.filter((x) => x.bark && x.eventPattern === `global_variable_changed:kit_ca${sh.n}_out`);
        assert.ok(onOut.length >= 1 && onOut.every((x) => /kit_key_caught === true/.test(x.condition)), 'the out-key practice cue is clean-run only');
        // A3 genrearm: a reload in the lead-in finds `asked` already set; the slip call must still play, once (not after the choice
        // is 'asked' mid-chat, not after an X close sets `talked`)
        const slipReload = slipBarks.find((x) => x.eventPattern === 'game_loaded');
        assert.equal(fires(slipReload, { ...live, [`kit_ca${sh.n}_asked`]: true, kit_key_caught: false }), true, 'the slip call re-arms with asked already set');
        assert.equal(fires(slipReload, { ...live, [`kit_ca${sh.n}_asked`]: true, kit_key_caught: false, [sh.choice]: 'asked' }), false, 'not mid-chat');
        assert.equal(fires(slipReload, { ...live, [`kit_ca${sh.n}_asked`]: true, kit_key_caught: false, [sh.choice.replace(/_choice$/, '_talked')]: true }), false, 'not after the chat was closed with X');
        const last = list[list.length - 1];
        assert.deepEqual([last.eventPattern, last.targetKnot, last.delayMs, last.whenPerceivable], ['game_loaded', `ca${sh.n}_visit`, 5500, true], 'the slip bark and its reload copy go last');
        assert.equal(list[list.length - 2].eventPattern, `global_variable_changed:kit_ca${sh.n}_there`);
    });

    test(`${sh.dir}: the tail timer cannot cut the slip scene short`, { skip }, () => {
        const timers = [];
        const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (typeof o.id === 'string' && o.startOnGlobal) timers.push(o); Object.values(o).forEach(walk); } };
        walk(scenario);
        const piece = { timers };
        const tail = (piece.timers || []).find((t) => t.id === `kit_ca${sh.n}_t_tail`);
        assert.ok(tail, 'the tail timer exists');
        if (sh.n === '10') {
            // A3 genrearm: a slip player who ignores the bark keeps the scene for 75 s, as in ca02 and ca09 (the clean tail stays 45 s)
            const slipTail = timers.find((t) => t.id === 'kit_ca10_t_tail_slip');
            assert.ok(slipTail, 'ca10 has a longer slip tail');
            assert.equal(slipTail.delayMs, 75000);
            assert.equal(new Function('globalVars', `return ${slipTail.condition}`)({ [sh.choice]: '', kit_key_caught: false }), true);
            assert.equal(new Function('globalVars', `return ${slipTail.condition}`)({ [sh.choice]: '', kit_key_caught: true }), false);
            assert.equal(new Function('globalVars', `return ${tail.condition}`)({ [sh.choice]: '', kit_key_caught: false }), false, 'the 45 s tail is clean-run only');
            assert.equal(new Function('globalVars', `return ${tail.condition}`)({ [sh.choice]: '', kit_key_caught: true }), true);
        }
        const s = new Story(darrenJson);
        s.variablesState[`kit_ca${sh.n}_out`] = true;
        s.variablesState[`kit_ca${sh.n}_asked`] = true;
        s.variablesState.kit_key_caught = false;
        s.ChoosePathString(`ca${sh.n}_visit`);
        s.Continue();   // first consequence line is on screen
        assert.equal(s.variablesState[sh.choice], '', 'the visit head does not mark the question as put');
        assert.equal(s.variablesState[sh.choice.replace(/_choice$/, '_heard')], true, 'the visit head marks heard');
        assert.notEqual(s.variablesState[sh.choice.replace(/_choice$/, '_talked')], true, 'heard is not talked');
        // even if "silent" lands mid-scene, the scene plays out and the practice choice is not skipped by the knot itself
        let text = '';
        while (s.canContinue) text += s.Continue();
        assert.equal(s.variablesState[sh.choice], 'asked', 'the question knot writes asked');
        const globals = { [sh.choice]: s.variablesState[sh.choice] };
        assert.equal(new Function('globalVars', `return ${tail.condition}`)(globals), false, 'the tail timer finds the choice already "asked"');
        assert.ok(s.currentChoices.length >= 3, 'the practice choices still follow');
    });

    test(`${sh.dir}: the visit scene plays once on a slip and is skipped on a clean run`, { skip }, () => {
        const run = (vars, start = 'start') => {
            const s = new Story(darrenJson);
            for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
            s.ChoosePathString(start);
            let text = '';
            while (s.canContinue) text += s.Continue();
            return { s, text };
        };
        const base = { [`kit_ca${sh.n}_out`]: true, [`kit_ca${sh.n}_asked`]: true };
        const slip = run({ ...base, kit_key_caught: false });
        const lines = slip.text.split('\n').filter((l) => l.startsWith('Darren Price:'));
        assert.equal(lines.length, 4, 'three consequence lines, then the practice question');
        assert.ok(slip.s.currentChoices.length >= 3, 'the practice choices still follow');
        assert.equal(slip.s.variablesState[sh.choice], 'asked');
        // the scene does not replay once the question has been put
        const again = run({ ...base, kit_key_caught: false, [sh.choice]: 'asked' });
        assert.equal(again.text.split('\n').filter((l) => l.startsWith('Darren Price:')).length, 1);
        // a clean run goes straight to the practice question
        const clean = run({ ...base, kit_key_caught: true });
        assert.equal(clean.text.split('\n').filter((l) => l.startsWith('Darren Price:')).length, 1);
        assert.equal(clean.s.variablesState[sh.choice], 'asked');
        assert.ok(clean.s.currentChoices.length >= 3);
        // each visit knot fires only in its own shell: the other shell's globals do not reach it
        const other = sh.n === '10' ? '05' : '10';
        const stray = run({ [`kit_ca${other}_out`]: true, kit_key_caught: false });
        assert.ok(!stray.text.includes(slip.text.split('\n')[0]), 'the other shell plays its own scene, not this one');
        const quiet = run({ kit_key_caught: false });
        assert.equal(quiet.text.split('\n').filter((l) => l.startsWith('Darren Price:')).length, 1, 'outside any slip shell Darren stays on his default line');
    });
}
