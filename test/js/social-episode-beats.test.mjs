// E3 (CA pilot mechanics plan): step-away beats as a list. The real runner, starter, model,
// framework and world-play in a jsdom document, with the harness of social-episode-step-away.test.mjs.
// Covers normalisation of the legacy flag, per-beat panels (a beat after `mistake` shows on the stage
// advance), Carry on writing the done global once, the waiting panel, the resumeOnDone watcher (grace,
// chat delay, another open), the load-time restart from saved state, facilitated skip, and
// world-play's returnPlayerTo.
// Run with: node --test test/js/social-episode-beats.test.mjs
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

const dir = mkdtempSync(join(tmpdir(), 'social-episode-beats-'));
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
    'utils/world-play.js', 'utils/constants.js', 'utils/player-costume.js', 'utils/player-avatar.js', 'systems/npc-manager.js', 'systems/npc-los.js', 'systems/talk-busy.js', 'systems/timed-text-hold.js', 'minigames/phone-chat/phone-chat-speaker.js'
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
console.error = (...a) => { const m = a.map(String).join(' '); errors.push(m); allErrors.push(m); process.stderr.write('ERR ' + m + '\n'); };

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
const { startEpisodeRunner, stepAwayHoldNow, startStepAwayWatchFromState } = await load('systems/episode-starter.js');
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
FW.registerScene('consequence-sandbox', StubOverlay);

// ── fixtures ─────────────────────────────────────────────────────────────────
const MID = { id: 'red_stick', after: 'mistake', event: 'episode_world_beat', readyGlobal: null, doneGlobal: 'drop_done',
    pickedKey: 'worldBeatPicked', strings: 'worldBeat', facilitated: false, resumeOnDone: true };
const POST = { id: 'found_stick', after: 'defend', event: 'episode_step_away', readyGlobal: 'kit_defend_done', doneGlobal: null,
    pickedKey: 'stepAwayPicked', strings: 'stepAway' };
const listEpisode = (extra = {}) => ({
    id: 'e1_fixture', role: 'finance', variant: 'full', conclusionTaskId: 'finish_episode',
    brand: { name: 'Fixture Foods', logoText: 'FIXTURE', accent: '#2f6f5e' },
    stages: ['brief', 'osint', 'mistake', 'flip', 'defend', 'debrief'],
    attack: { target: 'supplier_contact', siteIds: ['site_a'], accountIds: ['analyst'], defaultAccount: 'analyst', maxMessages: 1 },
    defend: { setId: 'fixture_inbox', stage: null, reportAlwaysVisible: true },
    strings: { brief: 'Brief line', worldBeat: 'Nilesh has something for you.', worldBeatHeading: 'Look up', worldBeatWaiting: 'Still out there.' },
    stepAways: [{ ...MID }, { ...POST }],
    ...extra
});
const legacyEpisode = (extra = {}) => {
    const { stepAways, ...rest } = listEpisode();
    return { ...rest, stages: ['brief', 'osint', 'write', 'flip', 'defend', 'debrief'], stepAway: true, ...extra };
};
const defendSet = () => ({
    id: 'fixture_inbox', scoringProfile: 'awareness', outcome: { setGlobalPrefix: 'episode_e1_fixture_defend_', passPercent: 0 },
    messages: [{ id: 'm1', from: 'A', subject: 'x', body: 'y' }, { id: 'm2', from: 'B', subject: 'z', body: 'w' }]
});
const ANSWERS = [
    { id: 'm1', verdict: 'report', flags: ['sender'], score: 100, ms: 900, correct: true },
    { id: 'm2', verdict: 'keep', flags: [], ms: 400, action: 'reply' }
];

const calls = { debrief: [], writes: [], spot: [], returns: 0, clears: 0 };
const timers = [];
let clock = 0;
let spotMoves = 0;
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
    measure() { return { written: true }; },
    startTriage(lockable, options) {
        const params = { requiresKeyboardInput: true, disableClose: true, onComplete: options.onComplete };
        if (!FW.startMinigame('inbox-triage', null, params)) return null;
        return params;
    },
    write(name, value, opts) {
        calls.writes.push([name, value]);
        return realWrite(name, value, opts);
    },
    now: () => clock,
    schedule: (fn, ms) => { const h = { fn, ms, live: true }; timers.push(h); return h; },
    clearScheduled: (h) => { if (h) h.live = false; },
    rememberSpot: (spot) => { calls.spot.push(spot); },
    clearSpot: () => { calls.clears++; },
    returnToSpot: () => { calls.returns++; spotMoves++; return true; }
};
const { writeGlobal: realWrite } = await load('systems/global-writer.js');

/** Run the watcher's pending timer once, advancing the clock by `ms`. */
function tick(ms = 300) {
    clock += ms;
    const live = timers.filter((t) => t.live);
    const t = live[live.length - 1];
    assert.ok(t, 'a watcher timer is pending');
    t.live = false;
    t.fn();
}
const pendingTimers = () => timers.filter((t) => t.live).length;

function setup(episode, globals = {}, state = {}) {
    while (FW.currentMinigame) FW.forceCloseMinigame();
    _resetDefendReemitsForTests();
    for (const t of timers) t.live = false;
    timers.length = 0;
    document.body.innerHTML = '';
    events.length = 0;
    listeners.clear();
    errors.length = 0;
    calls.debrief = []; calls.writes = []; calls.spot = []; calls.returns = 0; calls.clears = 0;
    spotMoves = 0;
    clock = 0;
    window.gameState = { globalVariables: { [M.stateKey(episode.id)]: state, se_awareness_records: {}, kit_defend_done: false, drop_done: false, ...globals } };
    window.gameScenario = { social: { awarenessEpisode: episode, triageSets: [defendSet()] } };
    window.mailState = { mailboxes: { analyst: { messages: [] } }, threads: {}, metrics: {} };
    window.stateSync = { sync() {} };
}
const kiosk = (id) => ({ scenarioData: { name: 'Kiosk', minigameData: { episodeId: id } } });
const open = (episode, extra = {}) => startEpisodeRunner(kiosk(episode.id), { deps, ...extra });
const cur = () => FW.currentMinigame;
const scene = () => cur()?._sceneType ?? null;
const epState = () => cur().getTestState().episode;
const stored = (id = 'e1_fixture') => window.gameState.globalVariables[M.stateKey(id)];
const q = (sel) => cur()?.container.querySelector(sel) ?? null;
const click = (sel) => { const n = q(sel); assert.ok(n, `no ${sel} in ${scene()}`); n.click(); };
const named = (name) => events.filter((e) => e.name === name);
const AT_MISTAKE = { v: 1, done: ['brief', 'osint'] };
/** Open at the mistake stage and finish it inside the open runner. */
function finishMistake(ep = listEpisode(), globals = {}, state = AT_MISTAKE) {
    setup(ep, globals, structuredClone(state));
    open(ep);
    assert.equal(epState().stage, 'mistake');
    cur()._complete('mistake');
}

// ── normalisation ────────────────────────────────────────────────────────────

test('E3 model: stepAway true normalises to the single post-defend beat', () => {
    const beats = M.stepAwayBeats(legacyEpisode());
    assert.deepEqual(beats, [{
        id: 'found_stick', after: 'defend', event: 'episode_step_away', readyGlobal: 'kit_defend_done', doneGlobal: null,
        pickedKey: 'stepAwayPicked', strings: 'stepAway', facilitated: true, resumeOnDone: false, role: 'practice',
        resumeGraceMs: null, resumeAfterGlobal: null, outcomeGlobal: null, holdDebrief: false, slipGlobal: null, slipOnly: false, required: false
    }]);
    assert.equal(M.stepAwayOn(legacyEpisode()), true);
    assert.equal(M.postDefendBeat(legacyEpisode()).id, 'found_stick');
    // the list form: same post-defend beat, plus the earlier one, in stage order
    const list = M.stepAwayBeats(listEpisode());
    assert.deepEqual(list.map((b) => b.id), ['red_stick', 'found_stick']);
    assert.equal(list[0].resumeOnDone, true);
    assert.equal(list[0].facilitated, false);
    assert.equal(M.stepAwayOn(listEpisode()), true);
    // the legacy flag is ignored when stepAways is set (a shell sets one form)
    assert.deepEqual(M.stepAwayBeats(listEpisode({ stepAway: true })).map((b) => b.id), ['red_stick', 'found_stick']);
});

test('E3 model: bad beats are dropped; twins, briefs and checks have none', () => {
    const ids = (ep) => M.stepAwayBeats(ep).map((b) => b.id);
    const ep = (stepAways) => listEpisode({ stepAways });
    assert.deepEqual(ids(ep([{ ...MID, after: 'debrief' }])), [], 'after the last stage');
    assert.deepEqual(ids(ep([{ ...MID, after: 'nowhere' }])), [], 'an undeclared stage');
    assert.deepEqual(ids(ep([{ ...MID }, { ...MID, id: 'b', pickedKey: 'other' }])), ['red_stick'], 'each after once');
    assert.deepEqual(ids(ep([{ ...MID }, { ...MID, id: 'b', after: 'brief' }])), ['red_stick'], 'pickedKey unique');
    assert.deepEqual(ids(ep([{ ...MID }, { ...MID, after: 'brief' }])), ['red_stick'], 'id unique');
    assert.deepEqual(ids(ep([{ ...MID, doneGlobal: null }])), [], 'resumeOnDone needs a doneGlobal');
    assert.deepEqual(ids(ep([{ ...MID, event: 'episode_step_away' }])), [], 'only the defend beat emits episode_step_away');
    assert.deepEqual(ids(ep([{ ...MID, pickedKey: 'done' }])), [], 'a state field is not a picked key');
    assert.deepEqual(ids(ep([{ ...MID, pickedKey: 'stage' }, { ...POST, after: 'defend', pickedKey: 'debriefSeen' }])), []);
    assert.equal(M.stepAwayOn(ep([{ ...MID }])), false, 'a list of earlier beats leaves the defend-time behaviours off');
    assert.equal(M.hasStepAwayBeats(ep([{ ...MID }])), true);
    // a twin (defendOnly) runs the beats whose stage it has: the list's mid-episode beat is dropped, the defend one kept
    const twin = { ...listEpisode(), variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'] };
    assert.deepEqual(M.stepAwayBeats(twin).map((b) => b.id), ['found_stick']);
    assert.equal(M.stepAwayOn(twin), true);
    const twinLegacy = { ...legacyEpisode(), variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'] };
    assert.deepEqual(M.stepAwayBeats(twinLegacy).map((b) => b.id), ['found_stick'], 'defendOnly + stepAway: true gives one beat');
    assert.equal(M.stepAwayOn(twinLegacy), true);
    assert.deepEqual(M.stepAwayBeats({ ...twinLegacy, stepAway: undefined }), [], 'a twin that does not author it has none');
    assert.deepEqual(M.stepAwayBeats({ ...legacyEpisode(), variant: 'brief', stages: ['brief'] }), [], 'brief gives none');
    assert.deepEqual(M.stepAwayBeats({ id: 'c', variant: 'full', stages: ['check'], stepAways: [MID] }), []);
    assert.deepEqual(M.stepAwayBeats({ ...listEpisode(), variant: 'brief' }), []);
    assert.deepEqual(M.stepAwayBeats({ ...legacyEpisode(), stages: ['brief', 'defend'] }), [], 'no debrief after defend');
});

test('E3 model: readState keeps a beat\'s own keys and nothing else; a legacy shell is unchanged', () => {
    const ep = listEpisode();
    const raw = { v: 1, done: ['brief'], worldBeatPicked: true, worldBeatPickedVia: 'lookup', stepAwayPicked: true, junk: 1, evilVia: 'x' };
    const s = M.readState(ep, raw);
    assert.equal(s.worldBeatPicked, true);
    assert.equal(s.worldBeatPickedVia, 'lookup');
    assert.equal(s.stepAwayPicked, true);
    assert.equal('junk' in s, false);
    assert.equal(M.readState(ep, { ...raw, worldBeatPickedVia: 'sideways' }).worldBeatPickedVia, undefined);
    // a legacy beat writes no Via key, whatever is stored
    const legacy = M.readState(legacyEpisode(), { v: 1, done: [], stepAwayPicked: true, stepAwayPickedVia: 'lookup', worldBeatPicked: true });
    assert.equal(legacy.stepAwayPicked, true);
    assert.equal('stepAwayPickedVia' in legacy, false);
    assert.equal('worldBeatPicked' in legacy, false);
});

test('E3 model: resumeBeatFromState starts only for Via "lookup"', () => {
    const ep = listEpisode();
    const at = (state) => M.resumeBeatFromState(ep, state)?.id ?? null;
    assert.equal(at({ worldBeatPicked: true, worldBeatPickedVia: 'lookup' }), 'red_stick');
    assert.equal(at({ worldBeatPicked: true, worldBeatPickedVia: 'resumed' }), null);
    assert.equal(at({ worldBeatPicked: true, worldBeatPickedVia: 'carry' }), null);
    assert.equal(at({ worldBeatPicked: true }), null);
    assert.equal(at({}), null);
    assert.equal(at(undefined), null);
    assert.equal(M.resumeBeatFromState(legacyEpisode(), { stepAwayPicked: true, stepAwayPickedVia: 'lookup' }), null);
});

test('E3 model: the success screen holds for the post-defend beat only, and a mid beat never holds it', () => {
    const done = { v: 1, done: ['brief', 'osint', 'mistake', 'flip', 'defend'] };
    assert.equal(M.stepAwayHeld(listEpisode(), done), true);
    assert.equal(M.stepAwayHeld(listEpisode({ stepAways: [MID] }), done), false);
    assert.equal(M.stepAwayHeld(listEpisode({ stepAways: [MID] }), { v: 1, done: ['brief', 'osint'] }), false);
    assert.equal(M.stepAwayHeld(legacyEpisode(), { v: 1, done: ['brief', 'osint', 'write', 'flip', 'defend'] }), true);
    const w = { gameScenario: { social: { awarenessEpisode: listEpisode() } }, gameState: { globalVariables: { [M.stateKey('e1_fixture')]: done } } };
    assert.equal(stepAwayHoldNow(w), true);
});

// ── the panel, in order ──────────────────────────────────────────────────────

test('E3 panel: a beat after mistake shows on the stage advance inside the open runner, with Look up enabled', () => {
    finishMistake();
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'flip');
    assert.deepEqual(epState().beatPanel, { id: 'red_stick', mode: 'choose' });
    assert.equal(q('.epr-heading').textContent, 'Look up');
    assert.equal(q('.epr-text').textContent, 'Nilesh has something for you.');
    assert.equal(q('.epr-look-up').disabled, false, 'no readyGlobal: enabled while kit_defend_done is false');
    assert.equal(q('.epr-carry-on').textContent, 'Skip this part');
    assert.equal(q('.epr-look-up').textContent, 'Go there');
    assert.equal(q('.stub-continue'), null, 'the flip is behind the panel');
    assert.equal(epState().stepAwayPanel, false);
});

test('E3 panel: Look up closes the runner, stores its own keys, emits once, and leaves stepAwayPicked unset', () => {
    finishMistake();
    const runner = cur();
    const btn = q('.epr-look-up');
    btn.click(); btn.click(); runner._lookUp(runner._pendingBeat?.()?.beat);
    assert.equal(cur(), null);
    const sent = named('episode_world_beat');
    assert.equal(sent.length, 1, 'once per beat');
    assert.deepEqual(sent[0].data, { episodeId: 'e1_fixture', beatId: 'red_stick' });
    assert.equal(sent[0].open, false, 'emitted after the runner closed');
    assert.equal(stored().worldBeatPicked, true);
    assert.equal(stored().worldBeatPickedVia, 'lookup');
    assert.equal('stepAwayPicked' in stored(), false);
    assert.equal(named('episode_step_away').length, 0);
    assert.equal(calls.spot.length, 1, 'the spot is recorded once');
    assert.equal(pendingTimers(), 1, 'the watcher is running');
    assert.deepEqual(stored().done, ['brief', 'osint', 'mistake']);
});

test('E3 panel: the post-defend panel still shows after the earlier beat was picked', () => {
    const ep = listEpisode();
    setup(ep, { kit_defend_done: false },
        { v: 1, done: ['brief', 'osint', 'mistake', 'flip'], worldBeatPicked: true, worldBeatPickedVia: 'resumed' });
    open(ep);
    assert.equal(epState().stage, 'defend');
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 50, reportRate: 0.5, verifyCount: 0, answers: ANSWERS.map((a) => ({ ...a })) };
    cur().complete(true);
    assert.equal(epState().stage, 'debrief');
    assert.equal(epState().stepAwayPanel, true);
    assert.equal(epState().beatPanel, null);
    assert.equal(q('.epr-look-up').disabled, true, 'the post-defend beat still waits for kit_defend_done');
    window.gameState.globalVariables.kit_defend_done = true;
    window.eventDispatcher.emit('global_variable_changed:kit_defend_done', {});
    assert.equal(q('.epr-look-up').disabled, false);
    click('.epr-look-up');
    assert.equal(named('episode_step_away').length, 1);
    assert.equal(stored().stepAwayPicked, true);
    assert.equal('stepAwayPickedVia' in stored(), false);
    assert.equal(stored().worldBeatPickedVia, 'resumed');
});

test('E3 panel: a beat after a child stage shows on the reopen after the child returned (closed-runner completion)', () => {
    const ep = listEpisode();
    setup(ep, {}, structuredClone(AT_MISTAKE));
    open(ep);
    const runner = cur();
    runner._completeWhileAway('mistake');
    while (FW.currentMinigame) FW.forceCloseMinigame();
    open(ep, { resume: true });
    assert.deepEqual(epState().beatPanel, { id: 'red_stick', mode: 'choose' });
});

test('E3 panel: a reload before a pick shows the panel again; a picked Carry on does not', () => {
    const ep = listEpisode();
    finishMistake(ep);
    while (FW.currentMinigame) FW.forceCloseMinigame();
    open(ep);
    assert.deepEqual(epState().beatPanel, { id: 'red_stick', mode: 'choose' });
    click('.epr-carry-on');
    while (FW.currentMinigame) FW.forceCloseMinigame();
    open(ep);
    assert.equal(epState().beatPanel, null);
    assert.equal(epState().stage, 'flip');
    assert.ok(q('.stub-continue'));
});

test('E3 panel: Carry on writes the done global true once, stores the key and carries on to the next stage', () => {
    finishMistake();
    click('.epr-carry-on');
    assert.equal(window.gameState.globalVariables.drop_done, true);
    assert.deepEqual(calls.writes.filter(([n]) => n === 'drop_done'), [['drop_done', true]]);
    assert.equal(stored().worldBeatPicked, true);
    assert.equal(stored().worldBeatPickedVia, 'carry');
    assert.equal(epState().beatPanel, null);
    assert.equal(epState().stage, 'flip');
    assert.ok(q('.stub-continue'), 'the flip shows');
    assert.equal(named('episode_world_beat').length, 0, 'Carry on emits nothing');
    assert.equal(pendingTimers(), 0, 'no watcher');
    // a second Carry on (a reopen cannot offer one) writes no second time
    cur()._carryOn(M.stepAwayBeats(cur().episode)[0]);
    assert.equal(calls.writes.filter(([n]) => n === 'drop_done').length, 1);
});

test('E3 panel: a beat without a doneGlobal writes nothing new on Carry on and no Via', () => {
    const plain = { id: 'peek', after: 'mistake', pickedKey: 'peekPicked', strings: 'worldBeat' };
    const ep = listEpisode({ stepAways: [plain, { ...POST }] });
    finishMistake(ep);
    const before = calls.writes.length;
    click('.epr-carry-on');
    const names = calls.writes.slice(before).map(([n]) => n);
    assert.deepEqual(names, [M.stateKey('e1_fixture')], 'only the state global');
    assert.equal(stored().peekPicked, true);
    assert.equal('peekPickedVia' in stored(), false);
    assert.equal(M.stepAwayBeats(ep)[0].event, 'episode_world_beat', 'the default event');
});

test('E3 panel: a reopen after Look up shows the waiting panel while the done global is false, then resumes at the next stage', () => {
    finishMistake();
    click('.epr-look-up');
    assert.equal(cur(), null);
    open(listEpisode());
    assert.deepEqual(epState().beatPanel, { id: 'red_stick', mode: 'waiting' });
    assert.equal(q('.epr-heading').textContent, 'Look up');
    assert.equal(q('.epr-text').textContent, 'Still out there.');
    assert.equal(q('.epr-look-up'), null, 'Carry on only');
    assert.ok(q('.epr-carry-on'));
    assert.equal(stored().worldBeatPickedVia, 'lookup', 'waiting is not the next stage starting');
    // the kiosk click stopped the watcher
    assert.equal(pendingTimers(), 0);
    // Carry on from the waiting panel writes the done global once
    click('.epr-carry-on');
    assert.equal(window.gameState.globalVariables.drop_done, true);
    assert.equal(calls.writes.filter(([n]) => n === 'drop_done').length, 1);
    assert.equal(stored().worldBeatPickedVia, 'carry');
    assert.equal(epState().stage, 'flip');
    assert.ok(q('.stub-continue'));
});

test('E3 panel: with the done global already true, a reopen resumes at the next stage and marks it resumed once', () => {
    finishMistake();
    click('.epr-look-up');
    window.gameState.globalVariables.drop_done = true;
    const writes = calls.writes.length;
    open(listEpisode());
    assert.equal(epState().beatPanel, null);
    assert.equal(epState().stage, 'flip');
    assert.equal(stored().worldBeatPickedVia, 'resumed');
    assert.equal(calls.writes.slice(writes).filter(([n]) => n === M.stateKey('e1_fixture')).length, 1);
    while (FW.currentMinigame) FW.forceCloseMinigame();
    const after = calls.writes.length;
    open(listEpisode());
    assert.equal(calls.writes.length, after, 'a second open writes no Via');
    assert.equal(stored().worldBeatPickedVia, 'resumed');
});

test('E3 panel: facilitated runs skip a beat whose facilitated is false, and keep one that is not', () => {
    const fac = listEpisode({ facilitated: true });
    finishMistake(fac);
    assert.equal(epState().beatPanel, null);
    assert.equal(epState().paused, true, 'the pause stands in');
    const shown = listEpisode({ facilitated: true, stepAways: [{ ...MID, facilitated: true, resumeOnDone: false }, { ...POST }] });
    finishMistake(shown);
    assert.equal(epState().beatPanel?.id, 'red_stick');
    // a facilitated run stores nothing for a beat
    click('.epr-carry-on');
    assert.equal('worldBeatPicked' in stored(), false);
    // the legacy beat keeps its facilitated behaviour: no panel, a pause with Look up
    setup(legacyEpisode({ facilitated: true }), { kit_defend_done: true }, { v: 1, done: ['brief', 'osint', 'write', 'flip'] });
    open(legacyEpisode({ facilitated: true }));
    assert.equal(epState().beatPanel, null);
});

test('E3 panel: a legacy shell shows the same panel, copy and keys as before', () => {
    const ep = legacyEpisode();
    setup(ep, { kit_defend_done: true }, { v: 1, done: ['brief', 'osint', 'write', 'flip'] });
    open(ep);
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 50, reportRate: 0.5, verifyCount: 0, answers: ANSWERS.map((a) => ({ ...a })) };
    cur().complete(true);
    assert.equal(epState().stepAwayPanel, true);
    assert.equal(q('.epr-heading').textContent, 'Before the debrief');
    click('.epr-look-up');
    assert.deepEqual(named('episode_step_away').map((e) => e.data), [{ episodeId: 'e1_fixture' }]);
    assert.equal(stored().stepAwayPicked, true);
    assert.deepEqual(Object.keys(stored()).filter((k) => /Picked|Via/.test(k)), ['stepAwayPicked']);
    assert.equal(pendingTimers(), 0);
    assert.equal(calls.spot.length, 0);
});

// ── the resumeOnDone watcher ─────────────────────────────────────────────────

function lookUp() {
    finishMistake();
    click('.epr-look-up');
    assert.equal(cur(), null);
}

test('E3 watcher: waits for the done global, then a 4 s grace, then returns the learner and reopens at the next stage', () => {
    lookUp();
    tick(); tick(); tick();
    assert.equal(cur(), null, 'the global is false: nothing');
    window.gameState.globalVariables.drop_done = true;
    tick();                         // sees it, starts the grace
    assert.equal(calls.returns, 0);
    tick(3000);                     // 3 s of grace
    assert.equal(calls.returns, 0);
    assert.equal(cur(), null);
    tick(1000);                     // grace over
    return Promise.resolve().then(() => Promise.resolve()).then(() => {
        assert.equal(calls.returns, 1, 'moved to the spot once');
        assert.equal(scene(), 'episode-runner');
        assert.equal(epState().stage, 'flip');
        assert.equal(epState().beatPanel, null, 'resumes at the flip, not the panel');
        assert.equal(stored().worldBeatPickedVia, 'resumed');
        assert.equal(pendingTimers(), 0);
        assert.equal(calls.returns, 1);
    });
});

test('E3 watcher: an open chat delays it until the chat closes, then the grace runs again', async () => {
    lookUp();
    window.gameState.globalVariables.drop_done = true;
    FW.startMinigame('inbox-triage', null, { requiresKeyboardInput: true, disableClose: true });
    tick(); tick(5000); tick(5000);
    assert.equal(calls.returns, 0, 'a minigame is open');
    while (FW.currentMinigame) FW.forceCloseMinigame();
    tick();                          // grace starts now
    tick(3000);
    assert.equal(calls.returns, 0);
    tick(1000);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(calls.returns, 1);
    assert.equal(scene(), 'episode-runner');
});

test('E3 watcher: a chat that opens during the grace restarts it', async () => {
    lookUp();
    window.gameState.globalVariables.drop_done = true;
    tick(); tick(2000);
    FW.startMinigame('inbox-triage', null, { requiresKeyboardInput: true, disableClose: true });
    tick(2000);
    while (FW.currentMinigame) FW.forceCloseMinigame();
    tick(); tick(3000);
    assert.equal(calls.returns, 0);
    tick(1000);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(calls.returns, 1);
});

// ── E1b: per-beat resumeGraceMs / resumeAfterGlobal ─────────────────────────

const midWith = (extra) => listEpisode({ stepAways: [{ ...MID, ...extra }, { ...POST }] });

test('E1b model: resumeGraceMs is clamped to 2000..20000, a non-number is ignored, absent fields are null', () => {
    const get = (extra) => M.stepAwayBeats(midWith(extra)).find((b) => b.id === 'red_stick');
    assert.equal(get({}).resumeGraceMs, null);
    assert.equal(get({}).resumeAfterGlobal, null);
    assert.equal(get({ resumeGraceMs: 9000 }).resumeGraceMs, 9000);
    assert.equal(get({ resumeGraceMs: 100 }).resumeGraceMs, 2000);
    assert.equal(get({ resumeGraceMs: 99999 }).resumeGraceMs, 20000);
    assert.equal(get({ resumeGraceMs: '9000' }).resumeGraceMs, null);
    assert.equal(get({ resumeAfterGlobal: 'note_read' }).resumeAfterGlobal, 'note_read');
    assert.equal(get({ resumeAfterGlobal: 7 }).resumeAfterGlobal, null);
});

test('E1b watcher: a beat with resumeGraceMs 9000 holds the kiosk for 9 s, not 4', async () => {
    const ep = midWith({ resumeGraceMs: 9000 });
    finishMistake(ep, { drop_done: false });
    click('.epr-look-up');
    window.gameState.globalVariables.drop_done = true;
    tick();                       // starts the grace
    tick(4000); tick(4000);       // 8 s: the old 4 s grace would have fired
    assert.equal(calls.returns, 0, 'still waiting at 8 s');
    assert.equal(cur(), null, 'the kiosk has not returned');
    tick(1000);                   // 9 s
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(calls.returns, 1);
    assert.equal(scene(), 'episode-runner');
});

test('E1b watcher: resumeAfterGlobal holds the return until it is true, then the grace runs from there', async () => {
    const ep = midWith({ resumeAfterGlobal: 'note_read' });
    finishMistake(ep, { drop_done: false, note_read: false });
    click('.epr-look-up');
    window.gameState.globalVariables.drop_done = true;
    tick(); tick(6000); tick(6000);
    assert.equal(calls.returns, 0, 'done is true but the note is unread');
    window.gameState.globalVariables.note_read = true;
    tick();                       // grace starts now
    tick(3000);
    assert.equal(calls.returns, 0);
    tick(1000);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(calls.returns, 1);
});

test('E1b watcher: resumeAfterGlobal flipping back to false during the grace resets the grace', async () => {
    const ep = midWith({ resumeGraceMs: 5000, resumeAfterGlobal: 'note_read' });
    finishMistake(ep, { drop_done: false, note_read: false });
    click('.epr-look-up');
    window.gameState.globalVariables.drop_done = true;
    window.gameState.globalVariables.note_read = true;
    tick();                       // grace starts
    tick(4000);                   // 4 s of 5 s
    window.gameState.globalVariables.note_read = false;
    tick();                       // held again: the grace is dropped
    tick(4000); tick(4000);       // 8 s more: well past the old deadline
    assert.equal(calls.returns, 0, 'held while the after-global is false');
    window.gameState.globalVariables.note_read = true;
    tick();                       // a fresh grace starts here
    tick(4000);
    assert.equal(calls.returns, 0, 'the earlier 4 s do not count');
    tick(1000);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(calls.returns, 1);
});

test('E1b reload: the watcher restarted from saved state keeps the beat\'s grace and hold', async () => {
    const ep = midWith({ resumeGraceMs: 7000, resumeAfterGlobal: 'note_read' });
    setup(ep, { drop_done: true, note_read: false },
        { v: 1, done: ['brief', 'osint'], stage: 'mistake', worldBeatPicked: true, worldBeatPickedVia: 'lookup' });
    const { watchStepAway } = await load('minigames/episode-runner/episode-runner-minigame.js');
    const beat = await startStepAwayWatchFromState(window, (opts) => watchStepAway({ ...opts, schedule: deps.schedule, clearScheduled: deps.clearScheduled, now: deps.now }));
    assert.equal(beat.resumeGraceMs, 7000);
    tick(); tick(8000);
    assert.equal(cur(), null, 'held by resumeAfterGlobal');
    window.gameState.globalVariables.note_read = true;
    tick(); tick(6000);
    assert.equal(cur(), null, 'still inside 7 s');
    tick(1000);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(scene(), 'episode-runner');
});

test('E3 watcher: another open of the runner stops it and clears the spot with no move', () => {
    lookUp();
    assert.equal(pendingTimers(), 1);
    open(listEpisode());                  // a kiosk click
    assert.equal(pendingTimers(), 0, 'the pending tick is stopped');
    assert.equal(calls.clears, 1, 'the recorded spot is cleared');
    assert.equal(calls.returns, 0, 'nobody is moved');
    window.gameState.globalVariables.drop_done = true;
    assert.equal(pendingTimers(), 0);
});

test('E3 watcher: giving up after four hours logs a warning and reopens nothing', () => {
    lookUp();
    const warns = [];
    const orig = console.warn;
    console.warn = (...a) => { warns.push(a.join(' ')); };
    try {
        let n = 0;
        while (pendingTimers() && n < 50000) { tick(); n++; }
        assert.ok(n > 40000 && n < 50000, `stopped after ${n} ticks`);
    } finally { console.warn = orig; }
    assert.equal(pendingTimers(), 0);
    assert.ok(warns.some((w) => w.includes('step-away watch gave up')), warns.join('\n'));
    assert.equal(calls.returns, 0);
    assert.equal(cur(), null);
});

test('E3 watcher: no spot is touched when no Look up recorded one', () => {
    finishMistake();
    click('.epr-carry-on');
    while (FW.currentMinigame) FW.forceCloseMinigame();
    open(listEpisode());
    assert.equal(calls.clears, 0);
});

// ── a defendOnly twin whose post-defend beat is resumeOnDone (ca16 twin) ────

const POST_RESUME = { ...POST, doneGlobal: 'kit_ca16_done', resumeOnDone: true };
const twinResumeEpisode = () => ({ ...listEpisode({ id: 'e1_fixture_defend', stepAways: [{ ...POST_RESUME }] }),
    variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'] });
const TWIN_AT_DEFEND = { v: 1, done: ['brief'] };

test('E3 twin: a defendOnly episode keeps a post-defend beat with resumeOnDone and its doneGlobal', () => {
    const beats = M.stepAwayBeats(twinResumeEpisode());
    assert.deepEqual(beats.map((b) => [b.id, b.after, b.resumeOnDone, b.doneGlobal]), [['found_stick', 'defend', true, 'kit_ca16_done']]);
    assert.deepEqual(M.stepAwayBeats({ ...twinResumeEpisode(), stepAways: [{ ...POST_RESUME, doneGlobal: null }] }), [], 'still needs a doneGlobal');
});

function twinLookUp(globals = {}) {
    const ep = twinResumeEpisode();
    setup(ep, { kit_defend_done: true, kit_ca16_done: false, ...globals }, structuredClone(TWIN_AT_DEFEND));
    open(ep);
    assert.equal(epState().stage, 'defend');
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 50, reportRate: 0.5, verifyCount: 0, answers: ANSWERS.map((a) => ({ ...a })) };
    cur().complete(true);
    assert.equal(epState().stepAwayPanel, true, 'the twin shows the step-away panel');
    click('.epr-look-up');
    assert.equal(cur(), null, 'Look up closes the kiosk');
}

test('E3 twin: Look up on the twin starts the watcher; kit_ca16_done then reopens the debrief with no kiosk click', async () => {
    twinLookUp();
    assert.equal(named('episode_step_away').length, 1);
    assert.equal(stored('e1_fixture_defend').stepAwayPickedVia, 'lookup');
    assert.equal(pendingTimers(), 1, 'the watcher is running');
    tick(); tick();
    assert.equal(cur(), null, 'the ask is not answered yet');
    window.gameState.globalVariables.kit_ca16_done = true;
    tick(); tick(3000); tick(1000);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'debrief');
    assert.equal(epState().stepAwayPanel, false, 'the debrief, not the panel');
    assert.equal(calls.debrief.length, 1, 'the debrief rendered');
    assert.equal(stored('e1_fixture_defend').stepAwayPickedVia, 'resumed');
});

test('E3 twin: the kiosk does not reopen while the learner is walking; the grace restarts when the walk ends', async () => {
    twinLookUp();
    let walking = true;
    window.isPlayerWalking = () => walking;
    window.gameState.globalVariables.kit_ca16_done = true;
    tick(); tick(3000); tick(3000); tick(3000);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(cur(), null, 'still walking: the kiosk stays shut');
    assert.equal(calls.returns, 0, 'and nobody is moved back');
    walking = false;
    tick(); tick(3000);
    assert.equal(cur(), null, 'a fresh grace starts when the walk ends');
    tick(1000);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(scene(), 'episode-runner');
    delete window.isPlayerWalking;
});

test('E3 twin: a reload while the ask is held restarts the watcher; the debrief resumes after the answer', async () => {
    const ep = twinResumeEpisode();
    setup(ep, { kit_defend_done: true, kit_ca16_done: false },
        { v: 1, done: ['brief', 'defend'], stage: 'debrief', stepAwayPicked: true, stepAwayPickedVia: 'lookup' });
    const { watchStepAway } = await load('minigames/episode-runner/episode-runner-minigame.js');
    const beat = await startStepAwayWatchFromState(window, (opts) => watchStepAway({ ...opts, schedule: deps.schedule, clearScheduled: deps.clearScheduled, now: deps.now }));
    assert.equal(beat.id, 'found_stick');
    assert.equal(pendingTimers(), 1);
    tick(); tick();
    assert.equal(cur(), null);
    window.gameState.globalVariables.kit_ca16_done = true;
    tick(); tick(4000);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'debrief');
    assert.equal(calls.returns, 0, 'a reload has no spot to return to');
});

test('E3 twin: Carry on on a resumeOnDone twin beat starts no watcher', () => {
    const ep = twinResumeEpisode();
    setup(ep, { kit_defend_done: true }, structuredClone(TWIN_AT_DEFEND));
    open(ep);
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 50, reportRate: 0.5, verifyCount: 0, answers: ANSWERS.map((a) => ({ ...a })) };
    cur().complete(true);
    click('.epr-carry-on');
    assert.equal(pendingTimers(), 0);
    assert.equal(calls.debrief.length, 1);
});

test('E3 twin: the shipped ca16 full and twin both end their step-away with a resumeOnDone beat on kit_ca16_done', async () => {
    const { readFileSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    for (const name of ['ca16_insider_risk', 'ca16_insider_risk_defend']) {
        const sc = JSON.parse(readFileSync(fileURLToPath(new URL(`../../scenarios/${name}/scenario.json.erb`, import.meta.url)), 'utf8'));
        const epi = sc.social.awarenessEpisode;
        assert.equal('stepAway' in epi, false, `${name}: no legacy stepAway beside the list`);
        const beats = M.stepAwayBeats(epi);
        // the full episode also carries the two room world beats (ross_desk after mistake, corner after play); the twin has no world
        const worldBeats = name === 'ca16_insider_risk'
            ? [['mistake', 'episode_world_beat', null, 'ca16_w1_done', true], ['play', 'episode_world_beat', null, 'ca16_w2_done', true]]
            : [];
        assert.deepEqual(beats.map((b) => [b.after, b.event, b.readyGlobal, b.doneGlobal, b.resumeOnDone]),
            [...worldBeats, ['defend', 'episode_step_away', 'kit_defend_done', 'kit_ca16_done', true]], name);
        assert.ok(sc.globalVariables.kit_ca16_done === false, `${name}: the done global is declared`);
        for (const b of beats) assert.ok(sc.globalVariables[b.doneGlobal] === false, `${name}: ${b.doneGlobal} is declared`);
    }
});

// ── the reload start ─────────────────────────────────────────────────────────

test('E3 reload: the watcher starts from saved state alone: lookup yes; next stage opened, carry, nothing no', async () => {
    const ep = listEpisode();
    const run = async (state, globals = {}) => {
        setup(ep, globals, state);
        const started = [];
        const beat = await startStepAwayWatchFromState(window, (opts) => { started.push(opts); });
        return { beat, started };
    };
    const base = { v: 1, done: ['brief', 'osint', 'mistake'], worldBeatPicked: true };
    const r = await run({ ...base, worldBeatPickedVia: 'lookup' });
    assert.equal(r.beat.id, 'red_stick');
    assert.equal(r.started.length, 1);
    assert.equal(r.started[0].returnToSpot, null, 'a reload has no spot, so no move');
    assert.equal(r.started[0].reopen.resume, true);
    assert.equal(r.started[0].beat.doneGlobal, 'drop_done');
    // with the global already true, the watcher still starts (the reopen follows the grace)
    assert.equal((await run({ ...base, worldBeatPickedVia: 'lookup' }, { drop_done: true })).started.length, 1);
    for (const state of [{ ...base, worldBeatPickedVia: 'resumed', done: [...base.done, 'flip'] }, { ...base, worldBeatPickedVia: 'carry' }, { ...base }, {}]) {
        assert.equal((await run(state)).started.length, 0, JSON.stringify(state));
    }
    // a legacy shell, or no episode, starts nothing
    setup(legacyEpisode(), {}, { stepAwayPicked: true, stepAwayPickedVia: 'lookup' });
    assert.equal(await startStepAwayWatchFromState(window, () => assert.fail('no watcher')), null);
    window.gameScenario = { social: {} };
    assert.equal(await startStepAwayWatchFromState(window, () => assert.fail('no watcher')), null);
});

test('E3 reload: the real watcher started from saved state reopens the runner after the grace, with no move', async () => {
    const ep = listEpisode();
    setup(ep, { drop_done: true }, { v: 1, done: ['brief', 'osint', 'mistake'], worldBeatPicked: true, worldBeatPickedVia: 'lookup' });
    const { watchStepAway } = await load('minigames/episode-runner/episode-runner-minigame.js');
    await startStepAwayWatchFromState(window, (opts) => watchStepAway({ ...opts, schedule: deps.schedule, clearScheduled: deps.clearScheduled, now: deps.now }));
    // the reopen params carry no deps, so the runner uses its defaults; stub the strip/flip views on the instance via params
    assert.equal(pendingTimers(), 1);
    tick(); tick(4000);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'flip');
    assert.equal(stored().worldBeatPickedVia, 'resumed');
    assert.equal(calls.returns, 0);
});

// ── world-play ───────────────────────────────────────────────────────────────

const wp = await load('utils/world-play.js');
const fakePlayer = () => {
    const moves = [];
    return { moves, x: 10, y: 20, setPosition(x, y) { this.x = x; this.y = y; moves.push(['set', x, y]); }, body: { reset(x, y) { moves.push(['reset', x, y]); } } };
};

test('E3 world-play: returnPlayerTo cancels any walk and places the player; bad spots do nothing', () => {
    const player = fakePlayer();
    let paths = 0;
    assert.equal(wp.returnPlayerTo({ x: 5, y: 6 }, { player, cancelPath: () => { paths++; } }), true);
    assert.deepEqual(player.moves, [['set', 5, 6], ['reset', 5, 6]]);
    assert.equal(paths, 1);
    assert.equal(wp.returnPlayerTo(null, { player }), false);
    assert.equal(wp.returnPlayerTo({ x: NaN, y: 1 }, { player }), false);
    assert.equal(wp.returnPlayerTo({ x: 1, y: 1 }, {}), false, 'no player');
});

test('E3 world-play: the step-away spot is kept apart from the call origin', async () => {
    const player = fakePlayer();
    wp.setStepAwaySpot({ x: 50, y: 60 });
    assert.equal(wp.worldActive(), false, 'a step-away spot never makes worldActive true');
    assert.deepEqual(wp.getStepAwaySpot(), { x: 50, y: 60 });
    assert.equal(await wp.leaveWorld({}, { player }), false, 'leaveWorld reads origin only');
    assert.equal(wp.returnToStepAwaySpot({ player }), true);
    assert.deepEqual(player.moves, [['set', 50, 60], ['reset', 50, 60]]);
    assert.equal(wp.getStepAwaySpot(), null, 'the spot is forgotten once used');
    assert.equal(wp.returnToStepAwaySpot({ player }), false);
    wp.setStepAwaySpot({ x: 1, y: 2 });
    wp.clearStepAwaySpot();
    assert.equal(wp.returnToStepAwaySpot({ player }), false, 'cleared without a move');
    wp.setStepAwaySpot({ x: 'a' });
    assert.equal(wp.getStepAwaySpot(), null);
});

test('E3 world-play: leaveWorld still returns the learner to its origin through the same helper', async () => {
    const player = fakePlayer();
    const rooms = { r: { position: { x: 0, y: 0 }, map: { widthInPixels: 320, heightInPixels: 288 } } };
    await wp.enterWorld({ room: 'r', startRoom: 's', spawn: null, costume: null }, { player, rooms, cancelPath() {} });
    assert.equal(wp.worldActive(), true);
    player.moves.length = 0;
    assert.equal(await wp.leaveWorld({}, { player, cancelPath() {} }), true);
    assert.deepEqual(player.moves, [['set', 10, 20], ['reset', 10, 20]]);
    assert.equal(wp.worldActive(), false);
});

// A short timer, not setImmediate: with the phaser-alive resolve hook registered, a dynamic import() (even of a loaded module) answers from the hooks thread a little later.
const flush = () => new Promise((r) => setTimeout(r, 25));
const { readFileSync: readSrc } = await import('node:fs');

test('E3 watcher: closing the kiosk from the waiting panel re-arms the return; the beat ending then brings the learner back', async () => {
    lookUp();
    open(listEpisode());
    assert.deepEqual(epState().beatPanel, { id: 'red_stick', mode: 'waiting' });
    assert.equal(pendingTimers(), 0, 'no watcher while the panel is up');
    calls.spot.length = 0;
    window.player = { x: 321, y: 654 };
    FW.forceCloseMinigame();
    delete window.player;
    assert.equal(cur(), null);
    assert.equal(pendingTimers(), 1, 'the watcher is armed again on close');
    assert.equal(calls.spot.length, 1, 'the spot is recorded again');
    assert.deepEqual(calls.spot[0], { x: 321, y: 654 }, 'the spot is where the learner stands at the kiosk');
    tick(); tick();
    assert.equal(cur(), null, 'the global is still false');
    window.gameState.globalVariables.drop_done = true;
    tick();
    tick(4000);
    await flush();
    assert.equal(calls.returns, 1, 'one return');
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'flip');
    assert.equal(epState().beatPanel, null);
    assert.equal(stored().worldBeatPickedVia, 'resumed');
    assert.equal(pendingTimers(), 0);
});

test('E3 watcher: Carry on from the waiting panel, or a refreshed panel, leaves nothing armed on close', () => {
    lookUp();
    open(listEpisode());
    click('.epr-carry-on');
    FW.forceCloseMinigame();
    assert.equal(pendingTimers(), 0, 'carried on: no return to wait for');
});

test('E3 panel: Carry on from the waiting panel renders the next stage once', () => {
    lookUp();
    const orig = deps.renderFlipView;
    let renders = 0;
    deps.renderFlipView = (...a) => { renders++; return orig(...a); };
    try {
        open(listEpisode());
        assert.deepEqual(epState().beatPanel, { id: 'red_stick', mode: 'waiting' });
        renders = 0;
        click('.epr-carry-on');
    } finally {
        deps.renderFlipView = orig;
    }
    assert.equal(renders, 1, 'one render of the flip');
    assert.ok(q('.stub-continue'));
});

test('E3 panel: the waiting panel moves on when the done global lands while it is open', () => {
    lookUp();
    open(listEpisode());
    assert.deepEqual(epState().beatPanel, { id: 'red_stick', mode: 'waiting' });
    window.gameState.globalVariables.drop_done = true;
    window.eventDispatcher.emit('global_variable_changed:drop_done', true);
    assert.equal(epState().beatPanel, null);
    assert.equal(epState().stage, 'flip');
    assert.ok(q('.stub-continue'), 'the flip shows');
    assert.equal(stored().worldBeatPickedVia, 'resumed');
    FW.forceCloseMinigame();
    assert.equal(pendingTimers(), 0, 'the beat is over: nothing to re-arm');
});

test('E3 panel: a facilitated beat is not offered again on a reopen, and Look up emits once', () => {
    const ep = listEpisode({ facilitated: true, stepAways: [{ ...MID, facilitated: true, resumeOnDone: false }, { ...POST }] });
    finishMistake(ep);
    assert.equal(epState().beatPanel?.id, 'red_stick');
    click('.epr-look-up');
    assert.equal(named('episode_world_beat').length, 1);
    open(ep, { resume: true });
    assert.equal(epState().beatPanel, null, 'not offered again');
    assert.equal(named('episode_world_beat').length, 1, 'no second emit');
    cur()._lookUp(MID);
    assert.equal(named('episode_world_beat').length, 1, 'a second Look up does nothing');
});

test('E3 panel: the facilitated defend pause offers Look up only when the post-defend beat is facilitated', () => {
    const done = { v: 1, done: ['brief', 'osint', 'mistake', 'flip', 'defend'] };
    const off = listEpisode({ facilitated: true, stepAways: [{ ...MID }, { ...POST, facilitated: false }] });
    setup(off, { kit_defend_done: true }, structuredClone(done));
    open(off, { pauseAfter: 'defend' });
    assert.equal(epState().paused, true);
    assert.equal(q('.epr-look-up'), null, 'facilitated: false skips Look up');
    const on = listEpisode({ facilitated: true });
    setup(on, { kit_defend_done: true }, structuredClone(done));
    open(on, { pauseAfter: 'defend' });
    assert.equal(epState().paused, true);
    assert.ok(q('.epr-look-up'), 'a facilitated beat keeps it');
    click('.epr-look-up');
    open(on, { pauseAfter: 'defend' });
    assert.equal(q('.epr-look-up'), null, 'already stepped away: no dead Look up');
});

test('E3 panel: a mid beat with a ready global shows its own wait line, not the saved-result one', () => {
    const ep = listEpisode({ stepAways: [{ ...MID, readyGlobal: 'ready_g' }, { ...POST }] });
    finishMistake(ep, { ready_g: false });
    assert.equal(q('.epr-look-up').disabled, true);
    assert.equal(q('.epr-step-away-note').textContent, 'Go there is ready in a moment.');
    const own = listEpisode({ strings: { worldBeatReadyWait: 'Give Nilesh a moment.' }, stepAways: [{ ...MID, readyGlobal: 'ready_g' }, { ...POST }] });
    finishMistake(own, { ready_g: false });
    assert.equal(q('.epr-step-away-note').textContent, 'Give Nilesh a moment.');
    // the post-defend beat keeps the saved-result line
    setup(legacyEpisode(), { kit_defend_done: false }, { v: 1, done: ['brief', 'osint', 'write', 'flip', 'defend'] });
    open(legacyEpisode(), { stepAwayAfter: 'defend' });
    assert.match(q('.epr-step-away-note').textContent, /your result has saved/);
    // strings.stepAwayReadyWait replaces that default on the post-defend beat
    const custom = legacyEpisode({ strings: { stepAwayReadyWait: 'Hold on, saving.' } });
    setup(custom, { kit_defend_done: false }, { v: 1, done: ['brief', 'osint', 'write', 'flip', 'defend'] });
    open(custom, { stepAwayAfter: 'defend' });
    assert.equal(q('.epr-step-away-note').textContent, 'Hold on, saving.');
});

test('E3 panel: a beat after the mistake stage shows when a real sandbox scene completes and the framework reopens the runner', () => {
    const ep = listEpisode({ mistake: {} });
    setup(ep, {}, structuredClone(AT_MISTAKE));
    open(ep);
    click('.epr-launch');
    assert.equal(scene(), 'consequence-sandbox');
    cur().gameResult = { finished: true, mistakeChoices: {} };
    cur().complete(true);
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'flip');
    assert.deepEqual(epState().beatPanel, { id: 'red_stick', mode: 'choose' });
});

test('E3 world-play: with the default spot functions, Look up records the spot, the return puts the player back, a kiosk open forgets it', async () => {
    const { rememberSpot, clearSpot, returnToSpot, ...bare } = deps;
    const player = fakePlayer();
    window.player = player;
    const ep = listEpisode();
    const start = () => {
        setup(ep, {}, structuredClone(AT_MISTAKE));
        wp.clearStepAwaySpot();
        startEpisodeRunner(kiosk(ep.id), { deps: bare });
        cur()._complete('mistake');
        click('.epr-look-up');
    };
    start();
    await flush();
    assert.deepEqual(wp.getStepAwaySpot(), { x: 10, y: 20 }, 'the default recorded the spot');
    player.x = 300; player.y = 400;
    window.gameState.globalVariables.drop_done = true;
    tick();
    tick(4000);
    await flush();
    assert.deepEqual(player.moves.slice(-2), [['set', 10, 20], ['reset', 10, 20]], 'back at the Look-up spot');
    assert.equal(wp.getStepAwaySpot(), null);
    assert.equal(epState().stage, 'flip');
    // a kiosk open mid-beat forgets the spot with no move
    start();
    await flush();
    assert.deepEqual(wp.getStepAwaySpot(), { x: 10, y: 20 });
    player.moves.length = 0;
    startEpisodeRunner(kiosk(ep.id), { deps: bare });
    await flush();
    assert.equal(wp.getStepAwaySpot(), null, 'the default clear ran');
    assert.deepEqual(player.moves, []);
    delete window.player;
    while (FW.currentMinigame) FW.forceCloseMinigame();
});

test('E3 reload: main.js starts the watcher from saved state on game_loaded', () => {
    const main = readSrc(join(js, 'main.js'), 'utf8');
    assert.match(main, /import \{[^}]*startStepAwayWatchFromState[^}]*\} from '\.\/systems\/episode-starter\.js'/);
    assert.match(main, /once\('game_loaded'[\s\S]{0,200}startStepAwayWatchFromState\(window\)/);
});

// ── slice 1: data-driven labels, role tag and time line ──────────────────────

const LABELLED = { worldBeatGo: 'Plant the box', worldBeatSkip: 'Skip the attacker\'s side', worldBeatBack: 'I\'m done with the trap',
    worldBeatTime: 'About 3 minutes' };
const AT_DEFEND = { v: 1, done: ['brief', 'osint', 'write', 'flip', 'defend'] };
const openPost = (_ep, strings = {}) => {
    const e = legacyEpisode({ strings: { ...listEpisode().strings, ...strings } });
    setup(e, { kit_defend_done: true }, structuredClone(AT_DEFEND));
    open(e, { stepAwayAfter: 'defend' });
};

test('slice 1 model: role is kept when valid and otherwise takes the position default', () => {
    const roleOf = (stepAways) => M.stepAwayBeats(listEpisode({ stepAways })).map((b) => [b.id, b.role]);
    assert.deepEqual(roleOf([{ ...MID }, { ...POST }]), [['red_stick', 'scene'], ['found_stick', 'practice']]);
    assert.deepEqual(roleOf([{ ...MID, role: 'attack' }, { ...POST }]), [['red_stick', 'attack'], ['found_stick', 'practice']]);
    assert.deepEqual(roleOf([{ ...MID, role: 'nonsense' }, { ...POST, role: 'attack' }]), [['red_stick', 'scene'], ['found_stick', 'attack']]);
    assert.equal(M.postDefendBeat(legacyEpisode()).role, 'practice');
});

test('slice 1 choose mode: the labels come from <prefix>Go and <prefix>Skip, the time line sits under the body', () => {
    const ep = listEpisode({ strings: { ...listEpisode().strings, ...LABELLED }, stepAways: [{ ...MID, role: 'attack' }, { ...POST }] });
    finishMistake(ep);
    assert.equal(q('.epr-look-up').textContent, 'Plant the box');
    assert.equal(q('.epr-carry-on').textContent, "Skip the attacker's side");
    assert.equal(q('.epr-beat-time').textContent, 'About 3 minutes');
    assert.equal(q('.epr-text').nextElementSibling, q('.epr-beat-time'), 'the time line follows the body');
    assert.equal(q('.epr-back'), null);
});

test('slice 1 waiting mode: the one button reads <prefix>Back and there is no Skip label or Go button', () => {
    const ep = listEpisode({ strings: { ...listEpisode().strings, ...LABELLED }, stepAways: [{ ...MID, role: 'attack' }, { ...POST }] });
    finishMistake(ep);
    click('.epr-look-up');
    open(ep);
    assert.deepEqual(epState().beatPanel, { id: 'red_stick', mode: 'waiting' });
    assert.equal(q('.epr-look-up'), null);
    assert.equal(q('.epr-carry-on').textContent, "I'm done with the trap");
    assert.ok(!/Skip/.test(q('.epr-body').textContent), 'a learner who went out never sees Skip');
    assert.equal(q('.epr-beat-time'), null, 'no time line while waiting');
    assert.equal(q('.epr-beat-tag').textContent, "Attacker's side", 'the tag stays');
});

test('slice 1 defaults: the mid-beat and post-defend labels and the waiting copy', () => {
    const bare = listEpisode({ strings: { brief: 'Brief line' } });
    finishMistake(bare);
    assert.equal(q('.epr-heading').textContent, 'Out in the room');
    assert.equal(q('.epr-text').textContent, "There's something to do out in the room. Go there to play it, or skip this part. Your place on the kiosk is saved.");
    assert.equal(q('.epr-look-up').textContent, 'Go there');
    assert.equal(q('.epr-carry-on').textContent, 'Skip this part');
    click('.epr-look-up');
    open(bare);
    assert.equal(q('.epr-text').textContent, "Still out there. Go back to it, or press I'm done out there when you've finished.");
    assert.equal(q('.epr-carry-on').textContent, "I'm done out there");
    openPost(listEpisode({ strings: { brief: 'Brief line' } }));
    assert.equal(q('.epr-look-up').textContent, 'Go and see');
    assert.equal(q('.epr-carry-on').textContent, 'Straight to the debrief');
    assert.equal(q('.epr-text').textContent, 'Go and see how a case like this plays out here. It takes about 20 seconds, and your place on the kiosk is saved.');
});

test('slice 1 post-defend card: stepAwayGo, stepAwaySkip, stepAwayTag and stepAwayTime apply', () => {
    openPost(listEpisode(), { stepAwayGo: 'Take a look', stepAwaySkip: 'To the debrief', stepAwayTag: 'Your turn', stepAwayTime: 'About 20 seconds' });
    assert.equal(q('.epr-look-up').textContent, 'Take a look');
    assert.equal(q('.epr-carry-on').textContent, 'To the debrief');
    assert.equal(q('.epr-beat-tag').textContent, 'Your turn');
    assert.equal(q('.epr-beat-time').textContent, 'About 20 seconds');
});

test('slice 1 ready-wait note names the resolved Go label, and <prefix>ReadyWait still wins', () => {
    const ep = listEpisode({ strings: { ...listEpisode().strings, ...LABELLED }, stepAways: [{ ...MID, readyGlobal: 'ready_g', role: 'attack' }, { ...POST }] });
    finishMistake(ep, { ready_g: false });
    assert.equal(q('.epr-look-up').disabled, true);
    assert.equal(q('.epr-step-away-note').textContent, 'Plant the box is ready in a moment.');
    const post = legacyEpisode({ strings: { stepAwayGo: 'Take a look' } });
    setup(post, { kit_defend_done: false }, structuredClone(AT_DEFEND));
    open(post, { stepAwayAfter: 'defend' });
    assert.equal(q('.epr-step-away-note').textContent, 'Take a look is ready once your result has saved.');
});

test('slice 1 tag: per role, per position default, an own tag overrides and an empty string drops it', () => {
    const tagIn = (stepAways, strings = {}) => {
        finishMistake(listEpisode({ strings: { ...listEpisode().strings, ...strings }, stepAways }));
        return q('.epr-beat-tag')?.textContent ?? null;
    };
    assert.equal(tagIn([{ ...MID, role: 'attack' }, { ...POST }]), "Attacker's side");
    assert.equal(tagIn([{ ...MID, role: 'practice' }, { ...POST }]), 'Try it in the room');
    assert.equal(tagIn([{ ...MID, role: 'scene' }, { ...POST }]), null, 'a scene has no tag');
    assert.equal(tagIn([{ ...MID }, { ...POST }]), null, 'a mid beat with no role defaults to scene');
    assert.equal(tagIn([{ ...MID, role: 'attack' }, { ...POST }], { worldBeatTag: 'Your move' }), 'Your move');
    assert.equal(tagIn([{ ...MID, role: 'attack' }, { ...POST }], { worldBeatTag: '' }), null, "'' drops the tag");
    assert.ok(q('.epr-heading'), 'the heading still shows');
    openPost(listEpisode());
    assert.equal(q('.epr-beat-tag').textContent, 'Try it in the room', 'the post-defend default is practice');
    assert.equal(q('.epr-scrollbox').firstElementChild, q('.epr-beat-tag'), 'the tag sits above the heading');
    openPost(listEpisode(), { stepAwayTag: '' });
    assert.equal(q('.epr-beat-tag'), null);
});

test('slice 1: Ring again / Carry on is a different panel and keeps its words', () => {
    const src = readSrc(join(js, 'minigames/episode-runner/episode-runner-minigame.js'), 'utf8');
    assert.match(src, /CALL_AGAIN_COPY = Object\.freeze\(\{[^}]*again: 'Ring again', carryOn: 'Carry on'/);
});

test('E3: no console errors across the cases', () => {
    assert.deepEqual(errors, []);
});

// ── the debrief hold (ca07 R1205): a manual reopen never skips the post-defend scene ────

// The hold is opt-in per beat (holdDebrief: true; ca07 sets it, ca16 does not).
const holdEpisode = () => {
    const ep = twinResumeEpisode();
    ep.stepAways = [{ ...ep.stepAways[0], holdDebrief: true }];
    return ep;
};

const HELD_STATE = (via) => ({ v: 1, done: ['brief', 'defend'], stage: 'debrief', stepAwayPicked: true, stepAwayPickedVia: via });

test('debrief hold: a reopen after Look up shows the waiting card, not the debrief, until the done global lands', () => {
    const ep = holdEpisode();
    setup(ep, { kit_defend_done: true, kit_ca16_done: false }, HELD_STATE('lookup'));
    open(ep);
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'debrief');
    assert.ok(q('.epr-debrief-hold'), 'the waiting card is up');
    assert.equal(q('.stub-finish'), null, 'no debrief controls');
    assert.equal(calls.debrief.length, 0, 'the debrief did not render');
});

test('debrief hold: once the done global is set, a reopen renders the debrief', () => {
    const ep = holdEpisode();
    setup(ep, { kit_defend_done: true, kit_ca16_done: true }, HELD_STATE('lookup'));
    open(ep);
    assert.equal(q('.epr-debrief-hold'), null, 'no waiting card');
    assert.equal(calls.debrief.length, 1, 'the debrief rendered');
    assert.ok(q('.stub-finish'));
});

test('debrief hold: the open waiting card turns into the debrief when the done global lands', () => {
    const ep = holdEpisode();
    setup(ep, { kit_defend_done: true, kit_ca16_done: false }, HELD_STATE('lookup'));
    open(ep);
    assert.ok(q('.epr-debrief-hold'));
    window.gameState.globalVariables.kit_ca16_done = true;
    window.eventDispatcher.emit('global_variable_changed:kit_ca16_done', { name: 'kit_ca16_done', value: true });
    assert.equal(q('.epr-debrief-hold'), null);
    assert.equal(calls.debrief.length, 1, 'the debrief rendered');
});

test('debrief hold opt-in: a ca16-shaped beat (no holdDebrief) is never held; a reopen after Look up shows the debrief', () => {
    assert.equal(M.stepAwayBeats(twinResumeEpisode())[0].holdDebrief, false);
    assert.equal(M.stepAwayBeats(holdEpisode())[0].holdDebrief, true);
    assert.equal(M.stepAwayBeats({ ...twinResumeEpisode(), stepAways: [{ ...POST_RESUME, holdDebrief: 'yes' }] })[0].holdDebrief, false, 'only true opts in');
    const ep = twinResumeEpisode();
    setup(ep, { kit_defend_done: true, kit_ca16_done: false }, HELD_STATE('lookup'));
    open(ep);
    assert.equal(q('.epr-debrief-hold'), null, 'no waiting card');
    assert.equal(calls.debrief.length, 1, 'the debrief rendered, as before the hold existed');
});

test('debrief hold opt-in: the ca16-shaped step-away card (before Look up) is the normal card with Look up and Carry on', () => {
    const ep = twinResumeEpisode();
    setup(ep, { kit_defend_done: true, kit_ca16_done: false }, structuredClone(TWIN_AT_DEFEND));
    open(ep);
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 50, reportRate: 0.5, verifyCount: 0, answers: ANSWERS.map((a) => ({ ...a })) };
    cur().complete(true);
    assert.ok(q('.epr-look-up'), 'Look up is offered');
    assert.ok(q('.epr-carry-on'), 'the skip button is offered');
    assert.equal(q('.epr-debrief-hold'), null);
});

test('debrief hold way out: the card has an "I\'m done out there" button; it lifts the hold, writes the done global and shows the debrief', () => {
    const ep = holdEpisode();
    setup(ep, { kit_defend_done: true, kit_ca16_done: false }, HELD_STATE('lookup'));
    open(ep);
    assert.ok(q('.epr-debrief-hold'));
    const btn = q('.epr-debrief-hold .epr-carry-on') || q('.epr-carry-on');
    assert.ok(btn, 'the way-out button is on the card');
    assert.equal(btn.textContent, "I'm done out there");
    assert.equal(calls.debrief.length, 0);
    btn.click();
    assert.equal(q('.epr-debrief-hold'), null, 'the hold is lifted');
    assert.equal(calls.debrief.length, 1, 'the debrief rendered');
    assert.deepEqual(calls.writes.filter(([n]) => n === 'kit_ca16_done'), [['kit_ca16_done', true]]);
    assert.equal(stored('e1_fixture_defend').stepAwayPickedVia, 'carry');
});

test('debrief hold way out: stepAwayBack renames the button; the default text names a button that exists', () => {
    const ep = holdEpisode();
    ep.strings = { ...ep.strings, stepAwayBack: 'Back to the kiosk' };
    delete ep.strings.stepAwayWaiting;
    setup(ep, { kit_defend_done: true, kit_ca16_done: false }, HELD_STATE('lookup'));
    open(ep);
    assert.equal(q('.epr-carry-on').textContent, 'Back to the kiosk');
    const plain = holdEpisode();
    setup(plain, { kit_defend_done: true, kit_ca16_done: false }, HELD_STATE('lookup'));
    open(plain);
    const text = q('.epr-debrief-hold .epr-text')?.textContent || q('.epr-text').textContent;
    assert.match(text, /I'm done out there/);
    assert.doesNotMatch(text, /Still out there/, 'the hold card has its own default, not the generic waiting line');
    assert.ok(q('.epr-carry-on'), 'so the button it names is there');
});

test('debrief hold control: "Straight to the debrief" (Carry on) is not held', () => {
    const ep = holdEpisode();
    setup(ep, { kit_defend_done: true, kit_ca16_done: false }, HELD_STATE('carry'));
    open(ep);
    assert.equal(q('.epr-debrief-hold'), null, 'a carry never holds');
    assert.equal(calls.debrief.length, 1, 'the debrief rendered with the done global still false');
});

// ── the outcome-aware waiting card (ca07 R1205 item 4): opt-in beat.outcomeGlobal ────

const OUTCOME_COPY = 'The payment has gone through. The kiosk will bring you back for the debrief.';
const outcomeEpisode = (withOutcome = true) => {
    const ep = holdEpisode();
    ep.strings = { ...ep.strings, stepAwayWaiting: 'The call is still playing out.', stepAwayWaitingOutcome: OUTCOME_COPY };
    if (withOutcome) ep.stepAways = [{ ...ep.stepAways[0], outcomeGlobal: 'kit_ca16_moved' }];
    return ep;
};
const setGlobal = (name, value) => {
    window.gameState.globalVariables[name] = value;
    window.eventDispatcher.emit(`global_variable_changed:${name}`, { name, value });
};

test('outcome hold: the model carries outcomeGlobal (null when absent)', () => {
    assert.equal(M.stepAwayBeats(outcomeEpisode())[0].outcomeGlobal, 'kit_ca16_moved');
    assert.equal(M.stepAwayBeats(holdEpisode())[0].outcomeGlobal, null);
});

test('outcome hold: the open waiting card swaps to the outcome line, then releases to the debrief on done', () => {
    const ep = outcomeEpisode();
    setup(ep, { kit_defend_done: true, kit_ca16_done: false, kit_ca16_moved: false }, HELD_STATE('lookup'));
    open(ep);
    assert.equal(q('.epr-text').textContent, 'The call is still playing out.', 'generic line before the outcome');
    setGlobal('kit_ca16_moved', true);
    assert.ok(q('.epr-debrief-hold'), 'still the waiting card');
    assert.equal(q('.epr-text').textContent, OUTCOME_COPY, 'now the outcome line');
    assert.equal(calls.debrief.length, 0, 'no debrief yet');
    setGlobal('kit_ca16_done', true);
    assert.equal(q('.epr-debrief-hold'), null);
    assert.equal(calls.debrief.length, 1, 'released to the debrief');
});

test('outcome hold: a reopen after the outcome shows the outcome line straight away; done without an outcome still releases', () => {
    const ep = outcomeEpisode();
    setup(ep, { kit_defend_done: true, kit_ca16_done: false, kit_ca16_moved: true }, HELD_STATE('lookup'));
    open(ep);
    assert.equal(q('.epr-text').textContent, OUTCOME_COPY);
    const ep2 = outcomeEpisode();
    setup(ep2, { kit_defend_done: true, kit_ca16_done: false, kit_ca16_moved: false }, HELD_STATE('lookup'));
    open(ep2);
    setGlobal('kit_ca16_done', true);
    assert.equal(calls.debrief.length, 1, 'the ringback path (done with no outcome) releases');
});

test('outcome hold control: a beat without outcomeGlobal keeps the generic line and ignores the outcome string', () => {
    const ep = outcomeEpisode(false);
    setup(ep, { kit_defend_done: true, kit_ca16_done: false, kit_ca16_moved: false }, HELD_STATE('lookup'));
    open(ep);
    setGlobal('kit_ca16_moved', true);
    assert.equal(q('.epr-text').textContent, 'The call is still playing out.');
    setGlobal('kit_ca16_done', true);
    assert.equal(calls.debrief.length, 1);
});

// R1205 ca16 persona: "reopening the kiosk mid-desk then closing it ended the beat" (game 16838) could not be
// reproduced. Only the player's I'm done or the scenario's own timers write the done global; a reopen and a
// close from the waiting panel must not, and a second reopen must show the same waiting panel again.
test('R1205 mid-beat reopen: opening and closing the waiting panel (twice) writes no done global and keeps the beat live', () => {
    lookUp();
    calls.writes.length = 0;
    open(listEpisode());
    assert.deepEqual(epState().beatPanel, { id: 'red_stick', mode: 'waiting' });
    FW.forceCloseMinigame();
    open(listEpisode());
    assert.deepEqual(epState().beatPanel, { id: 'red_stick', mode: 'waiting' }, 'still waiting on the second reopen');
    FW.forceCloseMinigame();
    assert.equal(calls.writes.filter(([n]) => n === 'drop_done').length, 0, 'no done global written by a reopen and close');
    assert.notEqual(window.gameState.globalVariables.drop_done, true);
    assert.equal(stored().worldBeatPickedVia, 'lookup', 'still marked as looked up, not resumed');
});
