// ca12 walk-in E1c/E1d: the desk-mode defend stage. The real runner in jsdom (harness of
// social-episode-reread.test.mjs): the status panel at 0-5 done with no buttons, the start global
// written once, a malformed config falling back to the normal launch, six done building the exact
// answers, the save called once, completeStage storing defendProgress, no triage launch, the
// debrief opening, and a read-only reopen. Plus desk-mode.js helpers and the _rescoreDefend ==
// live-result equality.
// Run with: node --test test/js/episode-desk-mode.test.mjs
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

const dir = mkdtempSync(join(tmpdir(), 'episode-desk-mode-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/episode-runner-minigame.js', 'minigames/pretext-prep/pretext-hint.js', 'minigames/episode-runner/episode-model.js', 'minigames/episode-runner/desk-mode.js',
    'minigames/helpers/step-stepper.js',
    'minigames/episode-runner/step-strip.js', 'minigames/episode-runner/flip-view.js',
    'utils/global-condition.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/role-swap.js', 'systems/episode-starter.js',
    'systems/awareness-measure.js', 'systems/global-writer.js', 'systems/triage-starter.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js', 'systems/phish-rules.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'ui/influence-bar.js', 'systems/social-influence.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'ui/success-screen.js', 'utils/desktop-app.js', 'systems/bark-release-policy.js',
    'systems/npc-manager.js', 'systems/npc-los.js', 'minigames/phone-chat/phone-chat-speaker.js'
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


const { deskAnswers, deskProgress, deskStatusText, deskHeading, DESK_COPY } = await load('minigames/episode-runner/desk-mode.js');
const { buildTriageResult } = await load('minigames/inbox-triage/triage-result.js');

// ── fixtures ─────────────────────────────────────────────────────────────────
const SET = JSON.parse(readFileSync(join(here, '../../planning_notes/phishing_and_social_engineering/awareness/e12/defend.json'), 'utf8')).triageSets[0];
const IDS = SET.messages.map((m) => m.id);
const N = IDS.length;
const deskCfg = () => ({
    startGlobal: 'desk_started',
    items: Object.fromEntries(IDS.map((id, i) => [id, { verdict: `d${i}_verdict`, flags: `d${i}_flags`, done: `d${i}_done` }]))
});
const deskEpisode = (extra = {}) => ({
    id: 'e12_fixture_defend', role: 'reception', variant: 'defendOnly', conclusionTaskId: 'finish_episode',
    brand: { name: 'Fixture', logoText: 'FIX', accent: '#2f6f5e' },
    stages: ['brief', 'defend', 'debrief'],
    defend: { setId: SET.id, stage: null, reportAlwaysVisible: true, deskMode: deskCfg() },
    strings: { brief: 'Brief line' },
    ...extra
});

const calls = { debrief: [], measure: [], save: [], writes: [], startTriage: 0 };
const deps = {
    renderStepStrip(container) {
        const node = document.createElement('nav');
        container.appendChild(node);
        return { update() {}, destroy() { node.remove(); } };
    },
    renderFlipView() { return { destroy() {} }; },
    renderDebrief(container, opts) {
        calls.debrief.push(opts);
        const btn = document.createElement('button');
        btn.className = 'stub-finish';
        btn.addEventListener('click', () => opts.onFinish());
        container.appendChild(btn);
        return { destroy() {} };
    },
    measure(result, ctx) { calls.measure.push({ result, ctx }); return { written: true }; },
    saveResult(spec, result) { calls.save.push({ spec, result }); return Promise.resolve(); },
    passPercent: (set) => set?.outcome?.passPercent || 0,
    startTriage() { calls.startTriage++; return null; },
    write(name, value) {
        calls.writes.push({ name, value });
        window.gameState.globalVariables[name] = value;
        window.eventDispatcher.emit(`global_variable_changed:${name}`, { name, value });
    },
    now: () => 1234
};

function setup(episode, globals = {}) {
    while (FW.currentMinigame) FW.forceCloseMinigame();
    document.body.innerHTML = '';
    events.length = 0;
    listeners.clear();
    errors.length = 0;
    calls.debrief = []; calls.measure = []; calls.save = []; calls.writes = []; calls.startTriage = 0;
    window.gameState = { globalVariables: { [M.stateKey(episode.id)]: { v: 1, done: ['brief'] }, se_awareness_records: {}, ...globals } };
    window.gameScenario = { social: { awarenessEpisode: episode, triageSets: [SET] } };
    window.mailState = { mailboxes: { analyst: { messages: [] } }, threads: {}, metrics: {} };
}
const kiosk = (id) => ({ scenarioData: { name: 'Kiosk', minigameData: { episodeId: id } } });
const open = (episode) => startEpisodeRunner(kiosk(episode.id), { deps });
const cur = () => FW.currentMinigame;
const q = (sel) => cur()?.container.querySelector(sel) ?? null;
const stored = (id) => window.gameState.globalVariables[M.stateKey(id)];
const setGlobal = (name, value) => {
    window.gameState.globalVariables[name] = value;
    window.eventDispatcher.emit(`global_variable_changed:${name}`, { name, value });
};
// The six desk outcomes: reporting with picks (and one unknown id), trust, verify with "none", refuse
// with the log skipped, trust, report with one pick.
const PLAN = [
    ['report', 'tailgating,no_escort,not_a_tell'], ['trust', ''], ['verify', 'none'],
    ['delete', '-'], ['trust', ''], ['report', 'unlocked_screen']
];
const finishItem = (i) => {
    window.gameState.globalVariables[`d${i}_verdict`] = PLAN[i][0];
    window.gameState.globalVariables[`d${i}_flags`] = PLAN[i][1];
    setGlobal(`d${i}_done`, true);
};

test('a desk episode with 0 to 5 done shows plain text and no buttons', () => {
    const ep = deskEpisode();
    setup(ep);
    open(ep);
    for (let n = 0; n < N; n++) {
        assert.ok(q('.epr-desk'), `status panel at ${n} done`);
        assert.equal(q('.epr-desk .epr-text').textContent, `Visitors seen: ${n} of ${N}`);
        assert.equal(q('.epr-desk .epr-heading')?.textContent ?? 'Reception desk', 'Reception desk');
        assert.equal(cur().container.querySelectorAll('.epr-body button, .epr-desk button, .epr-launch').length, 0, 'no buttons');
        assert.ok(!q('.epr-launch'));
        if (n < N - 1) finishItem(n);
    }
    assert.equal(calls.save.length, 0);
    assert.equal(calls.debrief.length, 0);
    assert.ok(!errors.length, errors.join('\n'));
});

test('startGlobal is written once however often the stage renders, and not at all when already set', () => {
    const ep = deskEpisode();
    setup(ep);
    open(ep);
    finishItem(0); finishItem(1); finishItem(2);
    assert.equal(calls.writes.filter((w) => w.name === 'desk_started').length, 1);
    assert.equal(window.gameState.globalVariables.desk_started, true);
    // a reload with the signal already stored writes nothing
    setup(ep, { desk_started: true });
    open(ep);
    assert.equal(calls.writes.filter((w) => w.name === 'desk_started').length, 0);
});

test('malformed desk configs fall back to the normal launch panel', () => {
    const bad = [
        { startGlobal: 'desk_started', items: {} },
        { items: deskCfg().items },
        { startGlobal: 'desk_started' },
        { startGlobal: 'desk_started', items: { [IDS[0]]: { verdict: 'a', flags: 'b' } } }
    ];
    for (const cfg of bad) {
        const ep = deskEpisode({ defend: { setId: SET.id, stage: null, deskMode: cfg } });
        assert.equal(M.deskModeOf(ep), null);
        setup(ep);
        open(ep);
        assert.ok(q('.epr-launch'), 'normal launch button');
        assert.ok(!q('.epr-desk'));
        assert.equal(calls.writes.length, 0);
    }
    // a full (not defendOnly) episode ignores desk mode too
    const full = deskEpisode({ variant: 'full', stages: ['brief', 'osint', 'write', 'flip', 'defend', 'debrief'] });
    assert.equal(M.deskModeOf(full), null);
});

test('six done builds the exact answers, saves once and opens the debrief with no triage launch', async () => {
    const ep = deskEpisode();
    setup(ep);
    open(ep);
    for (let i = 0; i < N; i++) finishItem(i);
    assert.equal(calls.startTriage, 0, 'no triage launch');
    assert.ok(!FW.currentMinigame?.container.querySelector('.epr-launch'));
    assert.equal(calls.save.length, 1, 'saved once');
    assert.equal(calls.measure.length, 1);
    const { spec, result } = calls.save[0];
    assert.deepEqual(spec, { set: SET, stage: null, conclusionTaskId: 'finish_episode' });
    assert.equal(calls.debrief.length, 1, 'debrief opened');
    assert.ok(!calls.debrief[0].readOnly);
    assert.equal(calls.debrief[0].result, result);
    const by = Object.fromEntries(result.answers.map((a) => [a.id, a]));
    assert.equal(result.answers.length, N);
    // trust: sheetless, no flags, action comply
    assert.equal(by[IDS[1]].verdict, 'trust');
    assert.equal(by[IDS[1]].sheetless, true);
    assert.deepEqual(by[IDS[1]].flags, []);
    assert.equal(by[IDS[1]].action, 'comply');
    // report with picks, unknown id dropped
    assert.deepEqual(by[IDS[0]].flags, ['tailgating', 'no_escort']);
    assert.equal(by[IDS[0]].action, 'escalate');
    // "none": empty flags, none true
    assert.deepEqual(by[IDS[2]].flags, []);
    assert.equal(by[IDS[2]].none, true);
    assert.equal(by[IDS[2]].action, 'verify_callback');
    // stored state: defendProgress holds the six answers, stage complete
    const st = stored(ep.id);
    assert.equal(st.defendProgress.length, N);
    const prog = Object.fromEntries(st.defendProgress.map((a) => [a.id, a]));
    assert.equal(prog[IDS[3]].unflagged, true, '"-" is stored as unflagged');
    assert.equal(prog[IDS[2]].none, true);
    assert.equal(prog[IDS[1]].sheetless, true);
    assert.ok(Array.isArray(st.done) && st.done.includes('defend'));
    assert.ok(!errors.length, errors.join('\n'));
});

test('a second open after the finish is read-only: no save, no measure, no second debrief write', () => {
    const ep = deskEpisode();
    setup(ep);
    open(ep);
    for (let i = 0; i < N; i++) finishItem(i);
    const saved = JSON.parse(JSON.stringify(stored(ep.id)));
    const globalsAt = JSON.stringify(window.gameState.globalVariables);
    // reload: the stored state and every desk global survive
    setup(ep, { ...JSON.parse(globalsAt), [M.stateKey(ep.id)]: saved });
    open(ep);
    assert.equal(calls.save.length, 0, 'no second save');
    assert.equal(calls.measure.length, 0, 'no second measure');
    assert.equal(calls.startTriage, 0);
    assert.equal(calls.writes.length, 0, 'nothing written on reopen');
    assert.ok(!q('.epr-desk'));
});

test('a reload with all six done but the stage not yet complete finishes in place', () => {
    const ep = deskEpisode();
    const g = {};
    for (let i = 0; i < N; i++) { g[`d${i}_verdict`] = PLAN[i][0]; g[`d${i}_flags`] = PLAN[i][1]; g[`d${i}_done`] = true; }
    setup(ep, { ...g, desk_started: true });
    open(ep);
    assert.equal(calls.save.length, 1);
    assert.equal(calls.debrief.length, 1);
});

test('desk-mode helpers: progress, status text and heading', () => {
    const cfg = deskCfg();
    assert.deepEqual(deskProgress(cfg, {}), { done: 0, total: N, complete: false });
    assert.deepEqual(deskProgress(cfg, { d0_done: true, d1_done: 'yes' }), { done: 1, total: N, complete: false });
    const all = Object.fromEntries(IDS.map((_, i) => [`d${i}_done`, true]));
    assert.equal(deskProgress(cfg, all).complete, true);
    assert.equal(deskProgress({ items: {} }, {}).complete, false);
    assert.equal(deskProgress(null, null).total, 0);
    assert.equal(deskStatusText({}, { done: 2, total: 6 }), 'Visitors seen: 2 of 6');
    assert.equal(deskStatusText({ desk: { status: '{n}/{total} through' } }, { done: 2, total: 6 }), '2/6 through');
    assert.equal(deskStatusText({ desk: { status: '' } }, { done: 1, total: 6 }), 'Visitors seen: 1 of 6');
    assert.equal(deskHeading({}), DESK_COPY.heading);
    assert.equal(deskHeading({ desk: { heading: 'Front desk' } }), 'Front desk');
});

test('deskAnswers: each table row, unknown verdicts and ids', () => {
    const probe = buildTriageMessages(SET, { mailState: window.mailState || {}, social: {}, globals: {} });
    const cfg = deskCfg();
    const g = {};
    PLAN.forEach(([v, f], i) => { g[`d${i}_verdict`] = v; g[`d${i}_flags`] = f; });
    g.d4_verdict = 'nonsense'; // dropped
    const out = deskAnswers(cfg, g, SET, probe.messages);
    assert.equal(out.length, N - 1);
    assert.ok(!out.find((a) => a.id === IDS[4]));
    assert.deepEqual(out.find((a) => a.id === IDS[0]).flags, ['tailgating', 'no_escort']);
    assert.equal(out.find((a) => a.id === IDS[3]).unflagged, true);
    assert.equal(out.find((a) => a.id === IDS[2]).none, true);
    // every id unknown: nothing was named
    g.d0_flags = 'zzz';
    assert.equal(deskAnswers(cfg, g, SET, probe.messages).find((a) => a.id === IDS[0]).unflagged, true);
    // no messages: still builds, flags empty
    assert.ok(Array.isArray(deskAnswers(cfg, g, SET, [])));
    assert.deepEqual(deskAnswers(null, {}, SET, []), []);
});

test('_rescoreDefend on desk answers equals the shared builder over scoreTriage, with tellsCredited', () => {
    // a clone of the set that credits tells on a full-marks verdict for calls, so tellsCredited can show
    const credited = { ...SET, scoring: { ...(SET.scoring || {}), tellsCreditedByVerdict: ['call'] } };
    const ep = deskEpisode();
    setup(ep);
    window.gameScenario.social.triageSets = [credited];
    open(ep);
    const probe = buildTriageMessages(credited, { mailState: window.mailState, social: {}, globals: {} });
    const g = {};
    PLAN.forEach(([v, f], i) => { g[`d${i}_verdict`] = v; g[`d${i}_flags`] = f; g[`d${i}_done`] = true; });
    const answers = deskAnswers(deskCfg(), g, credited, probe.messages);
    const viaRunner = cur()._rescoreDefend(answers);
    const s = scoreTriage({ messages: probe.messages, answers, profile: 'awareness', bands: credited.bands, passPercent: 0, scoring: credited.scoring, caughtVerdicts: credited.outcome?.messageCaughtVerdicts });
    const direct = buildTriageResult(s, answers, { setId: credited.id, stage: credited.stage, profile: 'awareness', passPercent: 0, total: probe.messages.length });
    assert.deepEqual(viaRunner, direct);
    assert.ok(viaRunner.answers.some((a) => a.tellsCredited === true), 'tellsCredited carried on credited answers');
    assert.ok('pass' in viaRunner && 'passPercent' in viaRunner);
});
