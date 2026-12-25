// A1 (CA wide plan): the slip-gated post-defend beat (slipGlobal, slipOnly). The harness of social-episode-step-away.test.mjs.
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

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'episode-slip-beat-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/episode-runner-minigame.js', 'minigames/pretext-prep/pretext-hint.js', 'minigames/episode-runner/episode-model.js', 'minigames/episode-runner/desk-mode.js',
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/episode-runner/step-strip.js', 'minigames/episode-runner/flip-view.js',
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

// ── fixtures for A1 ──────────────────────────────────────────────────────────
const beatOf = (extra = {}) => ({
    id: 'slip', after: 'defend', event: 'episode_step_away', readyGlobal: 'kit_defend_done', doneGlobal: 'kit_slip_done',
    slipGlobal: 'kit_key_caught', pickedKey: 'stepAwayPicked', strings: 'stepAway', resumeOnDone: true, ...extra
});
const slipEp = (beat = {}, extra = {}) => ({
    ...twinEpisode(), stepAway: undefined,
    stepAways: [beatOf(beat)],
    strings: {
        brief: 'Brief line', stepAwaySlipHeading: 'It got through', stepAwaySlip: 'The payment has gone. Go and see what it cost.',
        stepAwaySlipGo: 'See what happened'
    },
    ...extra
});
const G = { kit_key_caught: false, kit_slip_done: false };
const setGlobal = (name, value) => {
    window.gameState.globalVariables[name] = value;
    window.eventDispatcher.emit(`global_variable_changed:${name}`, { name, value });
};
/** The save landing: the key global first (same batch), then kit_defend_done. */
const saveLands = (caught) => { window.gameState.globalVariables.kit_key_caught = caught; setReady(); };
const buttons = () => [...cur().container.querySelectorAll('.epr-body button')].map((b) => b.className);
const doneWrites = () => named('global_variable_changed:kit_slip_done');
const SAVE_FAILED = 'triage_save_failed';

// ── the three card states ────────────────────────────────────────────────────

test('A1: saving shows first, with no Go and no Skip, and the slip card replaces it once the save lands', () => {
    const ep = slipEp();
    playDefend(ep, { ...G });
    assert.ok(epState().slipPhase === 'saving');
    assert.ok(q('.epr-slip-saving'));
    assert.ok(q('.epr-heading').textContent === 'Before the debrief');
    assert.ok(q('.epr-text').textContent === 'Saving your result. The next step opens in a moment.');
    assert.deepEqual(buttons(), [], 'no buttons while saving');
    assert.ok(liveTimers().some((t) => t.ms === 20000), 'the 20 s wait is scheduled');
    saveLands(false);
    assert.ok(q('.epr-slip-saving') === null);
    assert.ok(q('.epr-slip-card'));
    assert.ok(q('.epr-heading').textContent === 'It got through');
    assert.ok(q('.epr-text').textContent === 'The payment has gone. Go and see what it cost.');
    assert.deepEqual(buttons(), ['epr-button aw-button epr-look-up'], 'Go only, no Skip');
    assert.ok(q('.epr-look-up').textContent === 'See what happened');
    assert.ok(q('.epr-carry-on') === null);
    assert.ok(liveTimers().filter((t) => t.ms === 20000).length === 0, 'the wait timer is cleared once decided');
    assert.ok(calls.debrief.length === 0);
});

test('A1: a slip card without its own copy falls back to the normal heading, line and Go label', () => {
    const ep = slipEp({}, { strings: { brief: 'b' } });
    playDefend(ep, { ...G });
    saveLands(false);
    assert.ok(q('.epr-slip-card'));
    assert.ok(q('.epr-heading').textContent === 'Before the debrief');
    assert.ok(q('.epr-text').textContent.startsWith('Go and see how a case like this plays out here'));
    assert.ok(q('.epr-look-up').textContent === 'Go and see');
    assert.ok(q('.epr-carry-on') === null);
});

test('A1: a player who caught the key message gets today\'s optional card, Skip included', () => {
    const ep = slipEp();
    playDefend(ep, { ...G });
    saveLands(true);
    assert.ok(q('.epr-slip-card') === null && q('.epr-slip-saving') === null);
    assert.ok(q('.epr-heading').textContent === 'Before the debrief');
    assert.ok(q('.epr-look-up').textContent === 'Go and see');
    assert.ok(q('.epr-carry-on').textContent === 'Straight to the debrief');
    assert.ok(q('.epr-look-up').disabled === false);
    // the clean Go route: press Go, come back through resumeOnDone
    click('.epr-look-up');
    assert.ok(stored(ep.id).stepAwayPickedVia === 'lookup');
    assert.ok(named('episode_step_away').length === 1);
    assert.ok(cur() === null, 'the runner closed');
    setGlobal('kit_slip_done', true);
    open(ep);
    assert.ok(calls.debrief.length === 1, 'the debrief opens (no hold: the key message was caught)');
    assert.ok(q('.epr-debrief-hold') === null);
});

test('A1: the clean player who skips goes straight to the debrief with Via carry', () => {
    const ep = slipEp();
    playDefend(ep, { ...G });
    saveLands(true);
    click('.epr-carry-on');
    assert.ok(calls.debrief.length === 1);
    assert.ok(stored(ep.id).stepAwayPicked === true && stored(ep.id).stepAwayPickedVia === 'carry');
    assert.ok(doneWrites().length === 1);
});

test('A1: slipOnly: saving while unsaved, then a clean run carries on to the debrief once (Via carry, one done write)', () => {
    const ep = slipEp({ slipOnly: true });
    playDefend(ep, { ...G });
    assert.ok(q('.epr-slip-saving'));
    assert.deepEqual(buttons(), []);
    assert.ok(calls.debrief.length === 0, 'never carries on before the result is saved');
    saveLands(true);
    assert.ok(calls.debrief.length === 1, 'straight to the debrief');
    assert.ok(q('.epr-step-away') === null);
    assert.ok(stored(ep.id).stepAwayPickedVia === 'carry' && stored(ep.id).stepAwayPicked === true);
    assert.ok(doneWrites().length === 1);
    assert.ok(named('episode_step_away').length === 0);
});

test('A1: slipOnly with a slip shows the slip card, Go only', () => {
    const ep = slipEp({ slipOnly: true });
    playDefend(ep, { ...G });
    saveLands(false);
    assert.ok(q('.epr-slip-card'));
    assert.deepEqual(buttons(), ['epr-button aw-button epr-look-up']);
    assert.ok(calls.debrief.length === 0);
});

// ── the save never arrives ───────────────────────────────────────────────────

test('A1: after 20 s with no save, today\'s card with Skip returns; Go does nothing until the save lands; a late save does not swap the card', () => {
    const ep = slipEp();
    playDefend(ep, { ...G });
    fireTimers(20000);
    assert.ok(q('.epr-slip-saving') === null);
    assert.ok(q('.epr-heading').textContent === 'Before the debrief');
    assert.ok(q('.epr-carry-on').textContent === 'Straight to the debrief');
    const go = q('.epr-look-up');
    assert.ok(go.disabled === true, 'Go waits for the save');
    go.click();
    assert.ok(named('episode_step_away').length === 0, 'Go before the save does nothing');
    saveLands(false); // a slip, but the page already fell back
    assert.ok(q('.epr-slip-card') === null, 'the card does not change in this page');
    assert.ok(q('.epr-heading').textContent === 'Before the debrief');
    assert.ok(q('.epr-carry-on'));
    assert.ok(q('.epr-look-up').disabled === false, 'Go is live once the save has landed');
});

test('A1: a failed save raises the fallback at once (no 20 s wait), and a slipOnly beat carries on to the debrief', () => {
    const ep = slipEp();
    playDefend(ep, { ...G });
    window.eventDispatcher.emit(SAVE_FAILED, {});
    assert.ok(q('.epr-carry-on'), 'Skip returns straight away');
    const only = slipEp({ slipOnly: true });
    playDefend(only, { ...G });
    assert.ok(calls.debrief.length === 0);
    window.eventDispatcher.emit(SAVE_FAILED, {});
    assert.ok(calls.debrief.length === 1);
    assert.ok(stored(only.id).stepAwayPickedVia === 'carry');
});

test('A1: slipOnly falls back to the debrief after 20 s', () => {
    const ep = slipEp({ slipOnly: true });
    playDefend(ep, { ...G });
    fireTimers(20000);
    assert.ok(calls.debrief.length === 1);
    assert.ok(stored(ep.id).stepAwayPickedVia === 'carry');
    assert.ok(doneWrites().length === 1);
});

test('A1: closing the kiosk while saving clears the wait timer', () => {
    const ep = slipEp();
    playDefend(ep, { ...G });
    assert.ok(liveTimers().some((t) => t.ms === 20000));
    FW.forceCloseMinigame();
    assert.ok(!liveTimers().some((t) => t.ms === 20000));
});

// ── Go, the hold card, the done global ───────────────────────────────────────

test('A1: slip Go writes Via lookup; the reopened kiosk shows the hold card; I\'m done out there carries on', () => {
    const ep = slipEp();
    playDefend(ep, { ...G });
    saveLands(false);
    click('.epr-look-up');
    assert.ok(stored(ep.id).stepAwayPicked === true && stored(ep.id).stepAwayPickedVia === 'lookup');
    assert.ok(named('episode_step_away').length === 1);
    assert.ok(cur() === null);
    open(ep);
    assert.ok(q('.epr-debrief-hold'), 'the debrief is held behind the scene');
    assert.ok(calls.debrief.length === 0);
    assert.ok(q('.epr-carry-on').textContent === "I'm done out there");
    assert.ok(stored(ep.id).stepAwayPickedVia === 'resumed', 'the first open at the next stage marks it resumed');
    click('.epr-carry-on');
    assert.ok(calls.debrief.length === 1);
    assert.ok(stored(ep.id).stepAwayPickedVia === 'carry');
    assert.ok(doneWrites().length === 1 && window.gameState.globalVariables.kit_slip_done === true);
});

test('A1: the done global opens the debrief from the hold card', () => {
    const ep = slipEp();
    playDefend(ep, { ...G });
    saveLands(false);
    click('.epr-look-up');
    open(ep);
    assert.ok(q('.epr-debrief-hold'));
    setGlobal('kit_slip_done', true);
    assert.ok(q('.epr-debrief-hold') === null);
    assert.ok(calls.debrief.length === 1);
});

test('A1: reload on the saving card, the slip card and the hold card', () => {
    const ep = slipEp();
    playDefend(ep, { ...G });
    open(ep); // a second open before the save: saving again
    assert.ok(q('.epr-slip-saving'));
    saveLands(false);
    FW.forceCloseMinigame();
    open(ep);
    assert.ok(q('.epr-slip-card'), 'a reopen on the slip card shows the slip card');
    click('.epr-look-up');
    open(ep);
    assert.ok(q('.epr-debrief-hold'));
    FW.forceCloseMinigame();
    open(ep);
    assert.ok(q('.epr-debrief-hold'), 'and again after Via became resumed');
});

test('A1: _markResumed on a slip beat turns lookup into resumed once', () => {
    const ep = slipEp();
    playDefend(ep, { ...G });
    saveLands(false);
    click('.epr-look-up');
    assert.ok(stored(ep.id).stepAwayPickedVia === 'lookup');
    open(ep);
    assert.ok(stored(ep.id).stepAwayPickedVia === 'resumed');
    assert.ok(M.resumeBeatFromState(ep, stored(ep.id)) === null, 'a resumed beat does not restart the watcher');
});

// ── old saves, replay, seen ──────────────────────────────────────────────────

test('A1: an old save (picked, no Via) or a carried one is never held behind a scene', () => {
    for (const via of [undefined, 'carry']) {
        const ep = slipEp();
        const st = { v: 1, done: ['brief', 'defend'], stage: 'debrief', stepAwayPicked: true, ...(via ? { stepAwayPickedVia: via } : {}) };
        setup(ep, { [M.stateKey(ep.id)]: st, ...G, kit_defend_done: true });
        open(ep);
        assert.ok(q('.epr-debrief-hold') === null, `via ${via}`);
        assert.ok(q('.epr-step-away') === null);
        assert.ok(calls.debrief.length === 1, `via ${via}`);
    }
});

test('A1: a debrief already seen shows no card; a replay after the done global offers Skip again', () => {
    const ep = slipEp();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'defend'], stage: 'debrief', debriefSeen: true }, ...G, kit_defend_done: true });
    open(ep);
    assert.ok(q('.epr-step-away') === null);
    const ep2 = slipEp();
    setup(ep2, { [M.stateKey(ep2.id)]: { v: 1, done: ['brief', 'defend'], stage: 'debrief' }, ...G, kit_defend_done: true, kit_slip_done: true });
    open(ep2);
    assert.ok(q('.epr-slip-card') === null);
    assert.ok(q('.epr-look-up') && q('.epr-carry-on'), 'today\'s card, Skip included');
});

// ── facilitated ──────────────────────────────────────────────────────────────

test('A1: facilitated: no kiosk card; a slipOnly Look up shows only once ready and slipped', () => {
    const run = (beat, ready, caught) => {
        const ep = slipEp(beat, { facilitated: true });
        setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief'] }, ...G, kit_key_caught: caught, kit_defend_done: ready });
        open(ep);
        click('.epr-launch');
        cur().gameResult = { setId: 'fixture_inbox', percent: 50, reportRate: 0.5, verifyCount: 0, answers: ANSWERS.map((a) => ({ ...a })) };
        cur().complete(true);
        assert.ok(epState().paused === true);
        assert.ok(q('.epr-slip-saving') === null && q('.epr-slip-card') === null);
        return q('.epr-look-up') !== null;
    };
    assert.ok(run({}, true, true) === true, 'a plain slip beat keeps its Look up');
    assert.ok(run({ slipOnly: true }, true, true) === false, 'slipOnly, clean run: hidden');
    assert.ok(run({ slipOnly: true }, false, false) === false, 'slipOnly, not ready: hidden');
    assert.ok(run({ slipOnly: true }, true, false) === true, 'slipOnly, slipped: shown');
});

// ── model: malformed values, pinned shells, state ───────────────────────────

test('A1: malformed slipGlobal and slipOnly are ignored; a slip field off the defend beat is ignored', () => {
    for (const bad of [{ slipGlobal: 7 }, { slipGlobal: '' }, { slipGlobal: 'has space' }, { slipGlobal: null }, { slipGlobal: ['x'] }]) {
        const [b] = M.stepAwayBeats(slipEp({ ...bad, slipOnly: true }));
        assert.ok(b.slipGlobal === null && b.slipOnly === false, JSON.stringify(bad));
    }
    const [b2] = M.stepAwayBeats(slipEp({ slipOnly: 'yes' }));
    assert.ok(b2.slipGlobal === 'kit_key_caught' && b2.slipOnly === false);
    const full = { ...fullEpisode(), stepAway: undefined, stepAways: [{ id: 'w', after: 'write', doneGlobal: 'd', resumeOnDone: true, slipGlobal: 'kit_key_caught', slipOnly: true }, beatOf()] };
    const beats = M.stepAwayBeats(full);
    assert.ok(beats.find((b) => b.id === 'w').slipGlobal === null && beats.find((b) => b.id === 'w').slipOnly === false);
});

test('A1: pinned shells: stepAway true and plain beats keep slipGlobal null, today\'s card, and the state cleaner drops unknown Via', () => {
    for (const ep of [fullEpisode(), twinStepAwayEpisode(), { ...twinEpisode(), stepAways: [beatOf({ slipGlobal: undefined })] }]) {
        const [b] = M.stepAwayBeats(ep);
        assert.ok(b.slipGlobal === null && b.slipOnly === false, ep.id);
        playDefend(ep, { kit_defend_done: true });
        assert.ok(epState().slipPhase === null);
        assert.ok(q('.epr-step-away') && q('.epr-slip-saving') === null && q('.epr-slip-card') === null);
        assert.ok(q('.epr-look-up') && q('.epr-carry-on'));
    }
    const ep = slipEp();
    const cleaned = M.readState(ep, { v: 1, done: ['brief', 'defend'], stage: 'debrief', stepAwayPicked: true, stepAwayPickedVia: 'slip', slipped: true });
    assert.ok(!('stepAwayPickedVia' in cleaned) && !('slipped' in cleaned));
    const keep = M.readState(ep, { v: 1, done: ['brief', 'defend'], stage: 'debrief', stepAwayPicked: true, stepAwayPickedVia: 'resumed' });
    assert.ok(keep.stepAwayPickedVia === 'resumed');
});

test('A1: a full slip run adds no episode-state keys beyond the picked flag and its Via', () => {
    const plain = slipEp({ slipGlobal: undefined });
    playDefend(plain, { ...G, kit_defend_done: true });
    click('.epr-look-up');
    const base = Object.keys(stored(plain.id)).sort();
    const ep = slipEp();
    playDefend(ep, { ...G });
    saveLands(false);
    click('.epr-look-up');
    open(ep);
    click('.epr-carry-on');
    FW.forceCloseMinigame();
    const keys = Object.keys(stored(ep.id)).sort();
    for (const k of keys) assert.ok(base.includes(k) || ['debriefSeen', 'done', 'stage'].includes(k), `unexpected key ${k}`);
});

// ── episode-starter ──────────────────────────────────────────────────────────

test('A1: episodeBeatLiveNow and the success-screen hold for each Via on a slip beat', async () => {
    const S = await load('systems/episode-starter.js');
    const ep = slipEp();
    const base = { v: 1, done: ['brief', 'defend'], stage: 'debrief', stepAwayPicked: true };
    const live = (via, globals = {}) => {
        setup(ep, { [M.stateKey(ep.id)]: { ...base, ...(via ? { stepAwayPickedVia: via } : {}) }, ...G, kit_defend_done: true, ...globals });
        return S.episodeBeatLiveNow(window);
    };
    assert.ok(live('lookup') === true);
    assert.ok(live('resumed') === true, 'resumed and slipped: the scene is still live');
    assert.ok(live('resumed', { kit_key_caught: true }) === false);
    assert.ok(live('resumed', { kit_slip_done: true }) === false);
    assert.ok(live('carry') === false);
    assert.ok(live(undefined) === false, 'an old save with no Via is not live');
    // the success screen stays held until the debrief is done or seen, whatever the Via
    for (const via of ['lookup', 'carry', 'resumed', undefined]) {
        setup(ep, { [M.stateKey(ep.id)]: { ...base, ...(via ? { stepAwayPickedVia: via } : {}) }, ...G, kit_defend_done: true });
        assert.ok(S.stepAwayHoldNow(window) === true, `held, via ${via}`);
    }
    setup(ep, { [M.stateKey(ep.id)]: { ...base, stepAwayPickedVia: 'resumed', debriefSeen: true }, ...G, kit_defend_done: true });
    assert.ok(S.stepAwayHoldNow(window) === false);
});
