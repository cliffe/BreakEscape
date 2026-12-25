// Episode runner mfa stage and the `finished` flag (commit 6ccb948c9): X on the prompt scene
// ({finished:false}) keeps the stage open; a normal finish, or a result with no `finished`, advances.
// The real runner, starter, episode model and minigame framework (return-to included) in a
// jsdom document. The children (OSINT browser, mail client, triage) are stub overlays. Most
// cases pass stub views and a stub store as params.deps; the P7-I cases at the end run the
// real P7-B views and the real P7-C store, and the facilitated mode (11 N5).
// Run with: bundle exec node --test test/js/social-episode-mfa-finished.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'social-episode-mfa-finished-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/episode-runner-minigame.js', 'minigames/pretext-prep/pretext-hint.js', 'minigames/episode-runner/episode-model.js', 'minigames/episode-runner/desk-mode.js',
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/episode-runner/step-strip.js', 'minigames/episode-runner/flip-view.js',
    'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/role-swap.js', 'systems/episode-starter.js',
    'systems/awareness-measure.js', 'systems/global-writer.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js',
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
const alerts = [];
window.gameAlert = (msg) => alerts.push(msg);

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { SocialOverlayScene } = await load('minigames/framework/social-overlay.js');
const { EpisodeRunnerMinigame, defendCopy, defendSetKind, foldsResult, foldedHeadline, foldedWeakestNudge } = await load('minigames/episode-runner/episode-runner-minigame.js');
const { startEpisodeRunner } = await load('systems/episode-starter.js');
const M = await load('minigames/episode-runner/episode-model.js');
const FlipView = await load('minigames/episode-runner/flip-view.js');
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });
// ── stub children ────────────────────────────────────────────────────────────
const stub = { result: {} };
class StubOverlay extends SocialOverlayScene {
    init() { super.init(); this.mountCloseControl(this.gameContainer, 'Close'); }
}
class StubAuth extends StubOverlay {
    closeResult() { return { ...stub.result }; }
}
FW.registerScene('episode-runner', EpisodeRunnerMinigame);
FW.registerScene('osint-browser', StubOverlay);
FW.registerScene('mail-client', StubOverlay);
FW.registerScene('inbox-triage', StubOverlay);
FW.registerScene('authenticator', StubAuth);

const e3 = JSON.parse(readFileSync(join(here, 'fixtures/social_role_swap/e3_fragment.json'), 'utf8'));
const CALL_ID = 'quayholt_helpdesk_reset';
const deps = {
    renderStepStrip(container) {
        const node = document.createElement('nav');
        container.appendChild(node);
        return { update() {}, destroy() { node.remove(); } };
    },
    renderFlipView() { return { destroy() {}, getState() { return { shown: 'noSend', tells: [] }; } }; },
    renderDebrief() { return { destroy() {}, getState() { return {}; } }; },
    measure() { return { written: true }; },
    now: () => 1234,
    schedule: () => null,
    clearScheduled: () => {}
};
window.eventDispatcher.on = () => {};
window.eventDispatcher.off = () => {};

const episode = () => ({
    id: 'e3_fixture', role: 'helpdesk', variant: 'full', conclusionTaskId: 'finish_episode',
    brand: { name: 'Quayholt Insurance', logoText: 'QUAYHOLT', accent: '#6b4c9a' },
    stages: ['brief', 'osint', 'write', 'mfa', 'flip', 'defend', 'debrief'],
    attack: { callId: CALL_ID, siteIds: ['quayholt_site'], scored: false },
    defend: JSON.parse(JSON.stringify(e3.awarenessEpisode.defend)),
    mfa: JSON.parse(JSON.stringify(e3.mfa)),
    strings: {}
});
const kiosk = (id) => ({ scenarioData: { name: 'Kiosk', minigameData: { episodeId: id } } });
const cur = () => FW.currentMinigame;
const epState = () => cur().getTestState().episode;

// Opens the runner at the mfa stage, launches the authenticator and closes it with `result`.
// Returns the globals snapshot taken before the close, to check nothing else is written.
function closeMfaWith(result) {
    while (FW.currentMinigame) FW.forceCloseMinigame();
    document.body.innerHTML = '';
    const ep = episode();
    const globals = { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write'],
        sent: { kind: 'call', callId: CALL_ID, outcome: 'got_it' } }, se_awareness_records: {} };
    window.gameState = { globalVariables: globals };
    window.gameScenario = { social: { awarenessEpisode: ep, triageSets: JSON.parse(JSON.stringify(e3.triageSets)),
        intelFacts: e3.intelFacts, pretextNpcs: e3.pretextNpcs, characters: e3.characters } };
    window.mailState = { mailboxes: {}, threads: {}, metrics: {} };
    startEpisodeRunner(kiosk(ep.id), { deps });
    assert.equal(epState().stage, 'mfa');
    cur().container.querySelector('.epr-launch').click();
    assert.equal(cur()._sceneType, 'authenticator');
    const before = Object.keys(window.gameState.globalVariables).sort();
    stub.result = result;
    cur().requestClose();
    return { ep, before, after: Object.keys(window.gameState.globalVariables).sort() };
}
const doneList = (ep) => M.readState(ep, window.gameState.globalVariables[M.stateKey(ep.id)]).done;

test('mfa: a result with finished:false (X on the prompt scene) does not advance and writes no completion global', () => {
    const { ep, before, after } = closeMfaWith({ finished: false });
    assert.equal(cur()._sceneType, 'episode-runner', 'the runner reopens');
    assert.equal(epState().stage, 'mfa', 'still on mfa');
    assert.ok(!doneList(ep).includes('mfa'), 'mfa is not marked done');
    assert.deepEqual(after, before, 'no new global written');
});

test('mfa: a result with finished:true advances to the flip', () => {
    const { ep } = closeMfaWith({ finished: true });
    assert.equal(epState().stage, 'flip');
    assert.ok(doneList(ep).includes('mfa'), 'mfa marked done');
});

test('mfa: a result with no finished key advances as before the change', () => {
    const { ep } = closeMfaWith({});
    assert.equal(epState().stage, 'flip');
    assert.ok(doneList(ep).includes('mfa'), 'mfa marked done');
});
