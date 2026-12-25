// The shared `defend.practice` slot (caepfix): model, runner (both play orders, a twin, X, reload, skip once done).
// The real runner, flip view, model and minigame framework in a jsdom document, on inline fixtures and
// the play-stage-test scene as the practice scene (never a live scenarios/ca* file).
// Run with: node test/js/social-practice-slot.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'social-practice-slot-'));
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
    defend: { setId: 'fixture_inbox', stage: null,
        practice: { scene: 'play-stage-test', params: { heading: 'The week' },
            strings: { launchHeading: 'The week', launchText: 'Run it.', launchButton: 'Open the week' } } },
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

test('practiceConfigOf needs a scene; practicePending needs the defend stage and no record', () => {
    const ep = before();
    assert.equal(M.practiceConfigOf(ep), ep.defend.practice);
    assert.equal(M.practiceConfigOf({ ...ep, defend: { setId: 'x' } }), null);
    assert.equal(M.practiceConfigOf({ ...ep, defend: { practice: {} } }), null);
    assert.equal(M.practiceConfigOf({ ...ep, defend: { practice: 'week' } }), null);
    assert.equal(M.practiceConfigOf({}), null);
    assert.equal(M.practicePending(ep, { stage: 'defend' }), true);
    assert.equal(M.practicePending(ep, { stage: 'flip' }), false, 'only in the defend stage');
    assert.equal(M.practicePending(ep, { stage: 'defend', practice: { done: true } }), false);
    assert.equal(M.practicePending({ ...ep, defend: { setId: 'x' } }, { stage: 'defend' }), false);
    assert.equal(M.practicePending(ep, null), false);
});

test('practiceLaunchCopy: its own three lines, the engine\'s generic line for any missing one', () => {
    assert.deepEqual(M.practiceLaunchCopy(before()), { heading: 'The week', text: 'Run it.', button: 'Open the week' });
    const bare = { defend: { practice: { scene: 's', strings: { launchText: 'Just this.' } } } };
    const c = M.practiceLaunchCopy(bare);
    assert.equal(c.text, 'Just this.');
    assert.ok(c.heading.length > 0 && c.button.length > 0);
    assert.deepEqual(M.practiceLaunchCopy({ defend: { practice: { scene: 's' } } }), M.practiceLaunchCopy({}));
});

test('practiceLaunchParams: own params, then variant, playLanded and unsafeBeats, then the runner\'s extras', () => {
    const ep = before();
    const p = M.practiceLaunchParams(ep, null, { pst_landed: true }, { onComplete: 1 });
    assert.deepEqual(p, { heading: 'The week', variant: 'full', playLanded: true, unsafeBeats: [], onComplete: 1 });
    const q = M.practiceLaunchParams({ ...ep, variant: 'defendOnly', play: undefined }, { sandbox: [{ beat: 'b1', situation: 's' }] }, {});
    assert.equal(q.variant, 'defendOnly');
    assert.equal(q.playLanded, false);
    assert.deepEqual(q.unsafeBeats, ['b1']);
    const own = M.practiceLaunchParams({ ...ep, defend: { practice: { scene: 's', params: { variant: 'mine', k: 1 } } } }, null, null);
    assert.equal(own.variant, 'full', 'the engine\'s values win over authored params');
    assert.equal(own.k, 1);
});

test('practiceRecord: { done: true } for a finished result only', () => {
    assert.deepEqual(M.practiceRecord({ finished: true }), { done: true });
    assert.deepEqual(M.practiceRecord({ finished: true, picks: ['a'], score: 3 }), { done: true }, 'nothing else is kept');
    assert.equal(M.practiceRecord({ finished: false }), null);
    assert.equal(M.practiceRecord({}), null);
    assert.equal(M.practiceRecord(null), null);
    assert.equal(M.practiceRecord(undefined), null);
});

test('the record is kept by readState and completeStage, junk dropped, absent stays absent', () => {
    const ep = before();
    let st = M.completeStage(ep, M.readState(ep, null), 'brief');
    assert.ok(!('practice' in st), 'a fresh state has no key');
    st = M.completeStage(ep, st, 'play', { sent: { kind: 'play' } });
    st = M.completeStage(ep, st, 'flip');
    st = M.completeStage(ep, st, 'brief', { practice: { done: true, extra: 1 } });
    assert.deepEqual(st.practice, { done: true });
    assert.deepEqual(M.readState(ep, st).practice, { done: true }, 'survives a read');
    assert.deepEqual(M.readState(ep, { ...st, practice: { done: false } }).practice, undefined);
    assert.ok(!('practice' in M.readState(ep, { ...st, practice: 'yes' })));
    const stage = M.completeStage(ep, M.readState(ep, null), 'brief', { practice: { done: 1 } });
    assert.ok(!('practice' in stage), 'done must be true');
});

test('a defendOnly twin keeps the defend stage, so it runs the slot', () => {
    const twin = { ...before(), id: 'play_before_defend', variant: 'defendOnly' };
    assert.deepEqual(M.stagesFor(twin), ['brief', 'defend', 'debrief']);
    const st = M.completeStage(twin, M.readState(twin, null), 'brief');
    assert.equal(st.stage, 'defend');
    assert.equal(M.practicePending(twin, st), true);
});

// ── the runner ───────────────────────────────────────────────────────────────

const toDefend = (ep) => {
    click('.epr-start');
    click('.epr-launch');
    click('.epr-pst-land');
    click('.aw-continue');
    assert.equal(epState().stage, 'defend');
};
const finishInbox = () => {
    click('.epr-launch');
    assert.equal(scene(), 'inbox-triage', 'the inbox opened');
    cur().gameResult = { setId: 'fixture_inbox', percent: 80, reportRate: 0.5, verifyCount: 0, answers: [] };
    cur().complete(true);
};

test('play before the flip: the defend panel offers the practice first; finishing keeps the record; the next launch is the inbox', () => {
    const ep = before();
    setup(ep, { pst_landed: false });
    open(ep);
    toDefend(ep);
    assert.equal(cur().container.querySelector('.epr-heading').textContent, 'The week');
    assert.equal(cur().container.querySelector('.epr-launch').textContent, 'Open the week');
    assert.equal(epState().practiceDone, false);
    click('.epr-launch');
    assert.equal(scene(), 'play-stage-test');
    assert.equal(cur().params.heading, 'The week');
    assert.equal(cur().params.variant, 'full');
    assert.equal(cur().params.playLanded, true, 'the play stage landed');
    assert.deepEqual(cur().params.unsafeBeats, []);
    click('.epr-pst-land');
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'defend', 'the practice is a step in defend, not a stage');
    assert.equal(epState().practiceDone, true);
    assert.deepEqual(stored(ep.id).practice, { done: true });
    assert.notEqual(cur().container.querySelector('.epr-heading').textContent, 'The week', 'the panel moved on');
    finishInbox();
    click('.aw-finish');
    assert.deepEqual(stored(ep.id).done, ['brief', 'play', 'flip', 'defend', 'debrief']);
    assert.deepEqual(errors, []);
});

test('X on the practice keeps nothing; the slot restarts, also after a reload', () => {
    const ep = before();
    setup(ep, { pst_landed: false });
    open(ep);
    toDefend(ep);
    click('.epr-launch');
    cur().requestClose();
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().practiceDone, false);
    assert.ok(!('practice' in stored(ep.id)));
    assert.equal(cur().container.querySelector('.epr-heading').textContent, 'The week');
    reload(ep);
    assert.equal(epState().stage, 'defend');
    click('.epr-launch');
    assert.equal(scene(), 'play-stage-test', 'restarted');
    assert.equal(failed().length, 0);
});

test('a reload after the practice is done skips it and opens the inbox', () => {
    const ep = before();
    setup(ep, { pst_landed: false });
    open(ep);
    toDefend(ep);
    click('.epr-launch');
    click('.epr-pst-miss');
    assert.equal(epState().practiceDone, true, 'a finished result counts however the scene ended');
    reload(ep);
    assert.equal(epState().practiceDone, true);
    assert.notEqual(cur().container.querySelector('.epr-heading').textContent, 'The week');
    finishInbox();
    reload(ep);
    assert.equal(epState().stage, 'debrief');
    assert.equal(epState().practiceDone, true, 'kept through the debrief');
});

test('a reload mid-practice (before the record) lands on the practice again; a reload after the inbox never re-runs it', () => {
    const ep = before();
    setup(ep, { pst_landed: false });
    open(ep);
    toDefend(ep);
    reload(ep);
    assert.equal(cur().container.querySelector('.epr-heading').textContent, 'The week');
    click('.epr-launch');
    click('.epr-pst-land');
    reload(ep);
    click('.epr-launch');
    assert.equal(scene(), 'inbox-triage');
});

test('play after the flip: the practice still runs first in defend; playLanded false without a landedGlobal', () => {
    const ep = after();
    setup(ep);
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    choose(0); choose(1);
    click('.aw-continue');
    click('.epr-launch');
    click('.epr-pst-land');
    assert.equal(epState().stage, 'defend');
    assert.equal(cur().container.querySelector('.epr-heading').textContent, 'The week');
    click('.epr-launch');
    assert.equal(scene(), 'play-stage-test');
    assert.equal(cur().params.playLanded, false);
    assert.deepEqual(cur().params.unsafeBeats, ['b1']);
    click('.epr-pst-land');
    reload(ep);
    assert.equal(epState().practiceDone, true);
    finishInbox();
    click('.aw-finish');
    assert.deepEqual(stored(ep.id).done, ['brief', 'mistake', 'flip', 'play', 'defend', 'debrief']);
    assert.deepEqual(errors, []);
});

test('a defendOnly twin runs the practice after the brief, with variant defendOnly', () => {
    const ep = { ...before(), id: 'play_before_defend', variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'] };
    delete ep.play;
    setup(ep);
    open(ep);
    click('.epr-start');
    assert.equal(epState().stage, 'defend');
    assert.equal(cur().container.querySelector('.epr-heading').textContent, 'The week');
    click('.epr-launch');
    assert.equal(cur().params.variant, 'defendOnly');
    assert.equal(cur().params.playLanded, false);
    click('.epr-pst-land');
    reload(ep);
    assert.equal(epState().practiceDone, true);
    finishInbox();
    assert.deepEqual(errors, []);
});

test('an episode with no practice block is unchanged: defend opens the inbox straight away', () => {
    const ep = before();
    delete ep.defend.practice;
    setup(ep, { pst_landed: false });
    open(ep);
    toDefend(ep);
    assert.equal(epState().practiceDone, false);
    finishInbox();
    assert.ok(!('practice' in stored(ep.id)));
});

test('the scene\'s own params cannot shadow the engine\'s variant and playLanded', () => {
    const ep = before();
    ep.defend.practice.params = { heading: 'H', variant: 'forged', playLanded: 'forged' };
    setup(ep, { pst_landed: false });
    open(ep);
    toDefend(ep);
    click('.epr-launch');
    assert.equal(cur().params.variant, 'full');
    assert.equal(cur().params.playLanded, true);
});
