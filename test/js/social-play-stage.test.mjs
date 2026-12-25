// The shared `play` stage (caepfix): model, runner (both stage orders, landed, missed, X), flip view.
// The real runner, flip view, model and minigame framework in a jsdom document, on inline fixtures and
// the play-stage-test scene (never a live scenarios/ca* file).
// Run with: node test/js/social-play-stage.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'social-play-stage-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/episode-runner-minigame.js', 'minigames/pretext-prep/pretext-hint.js', 'minigames/episode-runner/episode-model.js', 'minigames/episode-runner/desk-mode.js',
    'minigames/helpers/step-stepper.js',
    'minigames/episode-runner/step-strip.js', 'minigames/episode-runner/flip-view.js',
    'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/role-swap.js',
    'utils/scroll-cue.js', 'minigames/episode-runner/consequence-sandbox.js', 'systems/episode-starter.js',
    'systems/awareness-measure.js', 'systems/global-writer.js',
    'minigames/play-stage-test/play-stage-test-minigame.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-kinds.js',
    'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js', 'systems/phish-rules.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'ui/influence-bar.js', 'systems/social-influence.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
const errors = [];
console.error = (...a) => errors.push(a.map(String).join(' '));

const events = [];
window.eventDispatcher = { emit(name, data) { events.push({ name, data }); } };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};
window.gameAlert = () => {};

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { EpisodeRunnerMinigame } = await load('minigames/episode-runner/episode-runner-minigame.js');
const { ConsequenceSandboxMinigame } = await load('minigames/episode-runner/consequence-sandbox.js');
const { PlayStageTestMinigame } = await load('minigames/play-stage-test/play-stage-test-minigame.js');
const { renderFlipView } = await load('minigames/episode-runner/flip-view.js');
const { startEpisodeRunner } = await load('systems/episode-starter.js');
const M = await load('minigames/episode-runner/episode-model.js');
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });
FW.registerScene('episode-runner', EpisodeRunnerMinigame);
FW.registerScene('consequence-sandbox', ConsequenceSandboxMinigame);
FW.registerScene('play-stage-test', PlayStageTestMinigame);

class StubTriage extends (await load('minigames/framework/social-overlay.js')).SocialOverlayScene {
    init() { super.init(); this.mountCloseControl(this.gameContainer, 'Close'); }
}
FW.registerScene('inbox-triage', StubTriage);

// ── fixtures ─────────────────────────────────────────────────────────────────
const flipStrings = () => ({
    flipHeading: 'What the call did',
    flipPlay: { landed: 'The call landed.', missed: 'The call did not land.' },
    stages: { play: { heading: 'The call', text: 'Make the call.', button: 'Ring' } }
});
const before = () => ({
    id: 'play_before', role: 'admin', variant: 'full',
    brand: { name: 'Fixture House', logoText: 'FIXTURE', accent: '#2f6f5e' },
    stages: ['brief', 'play', 'flip', 'defend', 'debrief'],
    play: { scene: 'play-stage-test', landedGlobal: 'pst_landed', params: { heading: 'Test scene' } },
    defend: { setId: 'fixture_inbox', stage: null },
    strings: { brief: 'A normal morning.', ...flipStrings() }
});
const mistake = () => ({
    scored: false,
    beats: [
        { id: 'b1', situation: 'First.', options: [{ id: 'bad1', label: 'Bad one' }, { id: 'ok1', label: 'Fine one', safe: true }] },
        { id: 'b2', situation: 'Second.', options: [{ id: 'bad2', label: 'Bad two' }, { id: 'ok2', label: 'Fine two', safe: true }] }
    ],
    flipBeat: 'b1'
});
const after = () => ({
    ...before(), id: 'play_after',
    stages: ['brief', 'mistake', 'flip', 'play', 'defend', 'debrief'],
    mistake: mistake(),
    flip: { mode: 'montage' },
    play: { scene: 'play-stage-test', params: {} },
    strings: { brief: 'A normal morning.', flipHeading: 'Later', stages: { play: { heading: 'Now you', text: 'Your turn.', button: 'Go' } } }
});
const defendSet = () => ({
    id: 'fixture_inbox', scoringProfile: 'awareness', outcome: { setGlobalPrefix: 'episode_x_defend_', passPercent: 0 },
    messages: [{ id: 'm1', from: 'A', subject: 'x', body: 'y' }]
});
const deps = {
    measure() { return { written: true }; },
    startTriage(lockable, options) {
        const params = { requiresKeyboardInput: true, disableClose: true, onComplete: options.onComplete };
        return FW.startMinigame('inbox-triage', null, params) ? params : null;
    },
    now: () => 1234
};

function setup(episode, globals = {}) {
    while (FW.currentMinigame) FW.forceCloseMinigame();
    document.body.innerHTML = '';
    events.length = 0;
    errors.length = 0;
    window.gameState = { globalVariables: { [M.stateKey(episode.id)]: {}, se_awareness_records: {}, ...globals } };
    window.gameScenario = { social: { awarenessEpisode: episode, triageSets: [defendSet()] } };
    window.mailState = { mailboxes: {}, threads: {}, metrics: {} };
}
const open = (episode) => startEpisodeRunner({ scenarioData: { name: 'Kiosk', minigameData: { episodeId: episode.id } } }, { deps });
const cur = () => FW.currentMinigame;
const scene = () => cur()?._sceneType ?? null;
const epState = () => cur().getTestState().episode;
const stored = (id) => window.gameState.globalVariables[M.stateKey(id)];
const click = (sel) => {
    const node = cur().container.querySelector(sel);
    assert.ok(node, `no ${sel} in ${scene()}`);
    node.click();
};
const choose = (n) => {
    const radios = cur().container.querySelectorAll('.epr-sbx-radio');
    radios[n].checked = true;
    radios[n].dispatchEvent(new window.Event('change', { bubbles: true }));
    click('.epr-sbx-confirm');
};
const failed = () => events.filter((e) => e.name === 'minigame_failed');
/** Close the open runner and reopen it from the saved state, as a page reload does. */
const reload = (ep) => { while (FW.currentMinigame) FW.forceCloseMinigame(); open(ep); };

// ── the model ────────────────────────────────────────────────────────────────

test('play is a stage id and an attack stage, so a defendOnly twin drops it', () => {
    assert.ok(M.STAGE_IDS.includes('play'));
    assert.ok(M.ATTACK_STAGES.includes('play'));
    assert.deepEqual(M.stagesFor(before()), ['brief', 'play', 'flip', 'defend', 'debrief']);
    assert.deepEqual(M.stagesFor(after()), ['brief', 'mistake', 'flip', 'play', 'defend', 'debrief']);
    const twin = { ...before(), id: 'play_before_defend', variant: 'defendOnly' };
    assert.deepEqual(M.stagesFor(twin), ['brief', 'defend', 'debrief']);
});

test('childLaunch(play): the scene and a copy of the params; null without a block or a scene', () => {
    const ep = before();
    const spec = M.childLaunch(ep, 'play');
    assert.equal(spec.kind, 'play');
    assert.equal(spec.sceneType, 'play-stage-test');
    assert.deepEqual(spec.params, { heading: 'Test scene' });
    assert.notEqual(spec.params, ep.play.params, 'a copy, not the block\'s own object');
    assert.equal(M.childLaunch({ ...ep, play: undefined }, 'play'), null);
    assert.equal(M.childLaunch({ ...ep, play: { landedGlobal: 'x' } }, 'play'), null);
    assert.deepEqual(M.childLaunch({ ...ep, play: { scene: 's' } }, 'play').params, {});
});

test('a { kind: "play" } sent record is kept by completeStage and readState, junk dropped', () => {
    const ep = before();
    let st = M.completeStage(ep, M.readState(ep, null), 'brief');
    st = M.completeStage(ep, st, 'play', { sent: { kind: 'play', junk: 1 } });
    assert.deepEqual(st.sent, { kind: 'play' });
    assert.equal(st.stage, 'flip');
    assert.deepEqual(M.readState(ep, st).sent, { kind: 'play' });
    st = M.completeStage(ep, st, 'flip');
    assert.equal(st.sent, null, 'the flip clears it');
});

test('playLanded reads only a true landedGlobal', () => {
    const ep = before();
    assert.equal(M.playLanded(ep, { pst_landed: true }), true);
    assert.equal(M.playLanded(ep, { pst_landed: false }), false);
    assert.equal(M.playLanded(ep, { pst_landed: 'true' }), false);
    assert.equal(M.playLanded(ep, {}), false);
    assert.equal(M.playLanded(ep, null), false);
    assert.equal(M.playLanded({ ...ep, play: { scene: 's' } }, { pst_landed: true }), false, 'no landedGlobal named');
    assert.equal(M.playLanded({}, { pst_landed: true }), false);
});

test('unsafeBeatsOf: [] without a sandbox, the ids, or null when any entry lacks a beat id', () => {
    assert.deepEqual(M.unsafeBeatsOf(null), []);
    assert.deepEqual(M.unsafeBeatsOf({}), []);
    assert.deepEqual(M.unsafeBeatsOf({ sandbox: [] }), []);
    assert.deepEqual(M.unsafeBeatsOf({ sandbox: [{ beat: 'b1', situation: 's' }, { beat: 'b2', situation: 't' }] }), ['b1', 'b2']);
    assert.equal(M.unsafeBeatsOf({ sandbox: [{ beat: 'b1', situation: 's' }, { situation: 't' }] }), null);
});

test('cleanRecapList keeps a string beat only; an entry without one gains no key', () => {
    const out = M.cleanRecapList([
        { situation: 's', beat: 'b1' },
        { situation: 't' },
        { situation: 'u', beat: 7 },
        { situation: 'v', beat: '' }
    ]);
    assert.deepEqual(out.map((r) => 'beat' in r), [true, false, false, false]);
    assert.equal(out[0].beat, 'b1');
});

// ── the runner, play before the flip ─────────────────────────────────────────

test('before the flip, landed: the panel opens the scene, Land writes the global, the flip leads with landed', () => {
    const ep = before();
    setup(ep, { pst_landed: false });
    open(ep);
    click('.epr-start');
    assert.equal(epState().stage, 'play');
    assert.equal(cur().container.querySelector('.epr-heading').textContent, 'The call');
    assert.equal(cur().container.querySelector('.epr-launch').textContent, 'Ring');
    assert.equal(cur().container.querySelector('.aw-step[data-stage="play"] .aw-step-label').textContent, 'Play');
    click('.epr-launch');
    assert.equal(scene(), 'play-stage-test');
    assert.equal(cur().params.landedGlobal, 'pst_landed', 'the block\'s landedGlobal reaches the scene');
    assert.equal(cur().params.heading, 'Test scene', 'play.params reach the scene');
    assert.deepEqual(cur().params.unsafeBeats, [], 'no sandbox: an empty list');
    click('.epr-pst-land');
    assert.equal(window.gameState.globalVariables.pst_landed, true);
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'flip');
    assert.equal(epState().playHeld, true);
    reload(ep);
    assert.equal(epState().stage, 'flip', 'the stage survives a reload');
    assert.equal(epState().playHeld, true);
    const flip = cur().container.querySelector('.aw-flip');
    assert.equal(flip.querySelector('.aw-heading').textContent, 'What the call did');
    assert.equal(flip.querySelector('.aw-play').textContent, 'The call landed.');
    assert.ok(!flip.querySelector('.aw-play').classList.contains('aw-missed'));
    assert.ok(flip.querySelector('.aw-defender-line') === null, 'no defender line after a play');
    click('.aw-continue');
    assert.equal(epState().stage, 'defend');
    assert.equal(epState().playHeld, false);
    assert.equal(window.gameState.globalVariables.pst_landed, true, 'the global is left alone');
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 80, reportRate: 0.5, verifyCount: 0, answers: [] };
    cur().complete(true);
    click('.aw-finish');
    assert.deepEqual(stored(ep.id).done, ['brief', 'play', 'flip', 'defend', 'debrief']);
    assert.equal(failed().length, 0);
    assert.deepEqual(errors, []);
});

test('before the flip, missed: finished without a write; the global stays false and the flip leads with missed', () => {
    const ep = before();
    setup(ep, { pst_landed: false });
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    click('.epr-pst-miss');
    assert.equal(window.gameState.globalVariables.pst_landed, false);
    assert.equal(epState().stage, 'flip');
    reload(ep);
    const lead = cur().container.querySelector('.aw-flip .aw-play');
    assert.equal(lead.textContent, 'The call did not land.');
    assert.ok(lead.classList.contains('aw-missed'));
    assert.equal(window.gameState.globalVariables.pst_landed, false);
});

test('X closes the scene, writes nothing and leaves the stage open to restart; survives a reload', () => {
    const ep = before();
    setup(ep, { pst_landed: false });
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    cur().requestClose();
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'play');
    assert.equal(epState().playHeld, false);
    assert.equal(window.gameState.globalVariables.pst_landed, false);
    assert.ok(!stored(ep.id).done.includes('play'));
    reload(ep);
    assert.equal(epState().stage, 'play');
    click('.epr-launch');
    assert.equal(scene(), 'play-stage-test', 'the scene restarts');
    assert.equal(failed().length, 0);
});

test('the kept hour: the scene saves its action ids through onProgress, a reload hands them back, Go again drops them, Continue clears them', () => {
    const ep = before();
    setup(ep, { pst_landed: false });
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    assert.equal(cur().params.hourProgress, null, 'a fresh stage hands the scene nothing');
    const ids = ['read', 'rule', 'copy', 'reply', 'reset', 'phone'];
    cur().params.onProgress(ids);
    assert.deepEqual(stored(ep.id).hourProgress, ids, 'kept in the episode state, ids only');
    assert.ok(!stored(ep.id).done.includes('play'), 'saving does not advance the stage');
    assert.equal(window.gameState.globalVariables.pst_landed, false, 'the landed global is left alone');
    cur().requestClose();
    reload(ep);
    assert.equal(epState().stage, 'play');
    click('.epr-launch');
    assert.deepEqual(cur().params.hourProgress, ids, 'the reopened scene is handed the kept hour');
    cur().params.onProgress(null);
    assert.ok(!('hourProgress' in stored(ep.id)), 'Go again drops it');
    cur().params.onProgress(ids);
    click('.epr-pst-land');
    assert.ok(stored(ep.id).done.includes('play'));
    assert.ok(!('hourProgress' in stored(ep.id)), 'Continue (the stage completing) clears it');
    assert.deepEqual(errors, []);
});

test('hourProgress: cleaned on read (small list of lowercase ids, no repeats), only for an episode with a play stage', () => {
    const ep = before();
    const read = (hourProgress, e = ep) => M.readState(e, { v: 1, done: ['brief'], hourProgress });
    assert.deepEqual(read(['read', 'rule']).hourProgress, ['read', 'rule']);
    for (const bad of [null, 'read', [], ['read', 'read'], ['Read'], ['<b>'], [1], ['aaaaaaaaaaaaa'], ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']]) {
        assert.ok(!('hourProgress' in read(bad)), JSON.stringify(bad));
    }
    assert.ok(!('hourProgress' in read(['read'], { ...ep, stages: ['brief', 'defend', 'debrief'] })), 'no play stage, no field');
    const done = M.completeStage(ep, read(['read', 'rule']), 'play', { sent: { kind: 'play' } });
    assert.ok(!('hourProgress' in done), 'completing play clears it');
    const kept = M.completeStage(ep, M.readState(ep, { v: 1, done: ['brief'] }), 'brief', { hourProgress: ['read'] });
    assert.deepEqual(kept.hourProgress, ['read']);
});

test('the aftermath list shows only when the play landed, and only when the episode carries one', () => {
    for (const landed of [true, false]) {
        const ep = { ...before(), flipAftermath: { heading: 'The account was reset.', items: [{ id: 'fa_sent', kind: 'email', folder: 'sent', from: 'a@fixture.example', to: 'b@fixture.example', subject: 'Reset', time: '15:08' }] } };
        setup(ep, { pst_landed: false });
        open(ep);
        click('.epr-start');
        click('.epr-launch');
        click(landed ? '.epr-pst-land' : '.epr-pst-miss');
        const flip = cur().container.querySelector('.aw-flip');
        assert.equal(flip.textContent.includes('The account was reset.'), landed, `landed=${landed}`);
    }
    const plain = before();
    setup(plain, { pst_landed: false });
    open(plain);
    click('.epr-start');
    click('.epr-launch');
    click('.epr-pst-land');
    assert.ok(cur().container.querySelector('.aw-flip').textContent.length > 0);
});

// ── the runner, play after the flip ──────────────────────────────────────────

test('after the flip: mistake -> montage flip -> play -> defend; landed global optional, sent held through defend', () => {
    const ep = after();
    setup(ep);
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    choose(0); choose(1);
    assert.equal(epState().stage, 'flip');
    assert.ok(cur().container.querySelector('.aw-montage'), 'the flip keeps its montage');
    assert.ok(cur().container.querySelector('.aw-play') === null, 'no play lead on the montage');
    click('.aw-continue');
    assert.equal(epState().stage, 'play');
    assert.equal(cur().container.querySelector('.epr-heading').textContent, 'Now you');
    click('.epr-launch');
    assert.equal(scene(), 'play-stage-test');
    assert.deepEqual(cur().params.unsafeBeats, ['b1'], 'the unsafe beat ids from the sandbox recap');
    assert.ok(!('landedGlobal' in cur().params), 'no landedGlobal authored, none passed');
    cur().requestClose();
    assert.equal(epState().stage, 'play', 'X leaves it open');
    click('.epr-launch');
    click('.epr-pst-land');
    assert.equal(epState().stage, 'defend');
    assert.equal(epState().playHeld, true, 'the record stays through defend');
    reload(ep);
    assert.equal(epState().stage, 'defend');
    assert.equal(epState().playHeld, true);
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 80, reportRate: 0.5, verifyCount: 0, answers: [] };
    cur().complete(true);
    click('.aw-finish');
    assert.deepEqual(stored(ep.id).done, ['brief', 'mistake', 'flip', 'play', 'defend', 'debrief']);
    assert.deepEqual(errors, []);
});

test('after the flip with an old sandbox recap (no beat ids), the scene gets unsafeBeats null', () => {
    const ep = after();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'mistake', 'flip'], sandbox: [{ situation: 'First.', chosen: 'Bad one', right: 'Fine one', reason: '' }] } });
    open(ep);
    assert.equal(epState().stage, 'play');
    click('.epr-launch');
    assert.equal(cur().params.unsafeBeats, null);
});

// ── the flip view ────────────────────────────────────────────────────────────

test('renderFlipView play: shown is play or playMissed; no replay, tells or defender line', () => {
    const strings = { flipHeading: 'H', flipPlay: { landed: 'Yes.', missed: 'No.' }, flipDefenderLine: 'Nope', continue: 'On' };
    for (const missed of [false, true]) {
        document.body.innerHTML = '<div id="h"></div>';
        let continued = 0;
        const view = renderFlipView(document.getElementById('h'), { play: true, missed, strings, onContinue: () => { continued++; } });
        assert.equal(view.getState().shown, missed ? 'playMissed' : 'play');
        assert.equal(document.querySelector('.aw-heading').textContent, 'H');
        assert.equal(document.querySelector('.aw-play').textContent, missed ? 'No.' : 'Yes.');
        assert.ok(document.querySelector('.aw-defender-line') === null);
        assert.ok(document.querySelector('.aw-flip-reader') === null);
        document.querySelector('.aw-continue').click();
        assert.equal(continued, 1);
        view.destroy();
    }
});

test('renderFlipView play: the lead is set as text, never markup', () => {
    document.body.innerHTML = '<div id="h"></div>';
    renderFlipView(document.getElementById('h'), { play: true, strings: { flipPlay: { landed: '<b>x</b>' } }, onContinue() {} });
    assert.ok(document.querySelector('.aw-play b') === null);
    assert.equal(document.querySelector('.aw-play').textContent, '<b>x</b>');
});
