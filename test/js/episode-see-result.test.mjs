// A finished check's kiosk panel offers "See your result": the stored inbox result, read only.
// Run with: node test/js/episode-see-result.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'see-result-'));
cpSync(join(here, '../../public/break_escape/js'), join(root, 'js'), { recursive: true });
writeFileSync(join(root, 'package.json'), '{"type":"module"}');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
const events = [];
window.eventDispatcher = { emit: (name) => events.push(name) };
window.stateSync = { sync() {}, syncConfirmed: async () => true };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};
window.gameAlert = () => {};

const load = (rel) => import(pathToFileURL(join(root, 'js', rel)).href);
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { EpisodeRunnerMinigame } = await load('minigames/episode-runner/episode-runner-minigame.js');
const { InboxTriageMinigame } = await load('minigames/inbox-triage/inbox-triage-minigame.js');
const { startEpisodeRunner } = await load('systems/episode-starter.js');
const starter = await load('systems/triage-starter.js');
const M = await load('minigames/episode-runner/episode-model.js');
window.MinigameFramework = FW;
window.startInboxTriageMinigame = starter.startInboxTriageMinigame;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });
FW.registerScene('episode-runner', EpisodeRunnerMinigame);
FW.registerScene('inbox-triage', InboxTriageMinigame);

const SET = {
    id: 'check_set', title: 'Final check', stage: 'post', feedbackMode: 'end', scoringProfile: 'awareness',
    outcome: { setGlobalPrefix: 'aw_{stage}_' },
    messages: [{ id: 'm1', from: 'a@example.test', subject: 'Invoice', body: 'Pay now',
        truth: { isPhish: true, correct: 'report', flags: ['urgency'], perFlagNote: { urgency: 'It rushes you.' } } }]
};
const EP = { id: 'post_fixture', variant: 'full', stages: ['check'], conclusionTaskId: 'finish_check',
    defend: { setId: 'check_set', stage: 'post' } };
const NOT_KEPT = 'Feedback on each message is not kept on this device.';
const tick = () => new Promise((r) => setTimeout(r, 5));
const cur = () => FW.currentMinigame;
const $ = (q) => cur().container.querySelector(q);
const open = (ep = EP) => startEpisodeRunner({ scenarioData: { minigameData: { episodeId: ep.id } } });
const globals = () => window.gameState.globalVariables;

/** Finish the check once, then leave the kiosk closed, as a learner does. */
async function finished(ep = EP, set = SET) {
    while (cur()) FW.forceCloseMinigame();
    window.localStorage.clear();
    starter._resetTriageStarterForTests();
    document.body.innerHTML = '';
    window.breakEscapeConfig = { gameId: 7 };
    window.gameState = { globalVariables: { [M.stateKey(ep.id)]: {}, se_awareness_records: {} } };
    window.gameScenario = { social: { awarenessEpisode: ep, triageSets: [set] } };
    open(ep);
    await tick();
    cur()._start();
    cur()._lockAnswer('m1', { id: 'm1', verdict: 'report', flags: ['urgency'], ms: 900 });
    cur()._finishSort();
    await tick();
    cur().finish();
    await tick();
}

test('See your result reopens the feedback, and closing it changes nothing', async () => {
    for (const leave of ['finish', 'requestClose']) {
        await finished();
        assert.equal(cur(), null);
        open();
        const saved = JSON.stringify(globals());
        const stored = JSON.stringify({ ...window.localStorage });
        events.length = 0;
        $('.epr-see-result').click();
        assert.equal(cur()._sceneType, 'inbox-triage');
        assert.match($('.tri-kept').textContent, /It rushes you\./);
        assert.equal($('.tri-again'), null);
        cur()[leave]();
        await tick();
        assert.equal(cur()._sceneType, 'episode-runner');
        assert.ok($('.epr-finished .epr-see-result'));
        assert.equal(JSON.stringify(globals()), saved);
        assert.equal(JSON.stringify({ ...window.localStorage }), stored);
        assert.deepEqual(events.filter((e) => /^global_variable_changed|triage/.test(e)), []);
    }
});

test('without kept choices it shows the score and the one line', async () => {
    await finished();
    window.localStorage.clear();
    open();
    $('.epr-see-result').click();
    assert.equal($('.tri-score').textContent, `${globals().aw_post_percent}%`);
    assert.equal($('.tri-not-kept').textContent, NOT_KEPT);
});

test('a host that hides the result keeps the figures hidden', async () => {
    await finished();
    window.breakEscapeConfig.awareness = { showResult: false };
    open();
    $('.epr-see-result').click();
    assert.equal($('.tri-score'), null);
});

test('no button without a stored result, or on a facilitated run', async () => {
    await finished();
    for (const k of Object.keys(globals())) if (k.startsWith('aw_')) delete globals()[k];
    open();
    assert.ok($('.epr-finished'));
    assert.equal($('.epr-see-result'), null);
    await finished();
    window.gameScenario.social.awarenessEpisode = { ...EP, facilitated: true };
    open();
    assert.ok($('.epr-finished'));
    assert.equal($('.epr-see-result'), null);
});

test('a start check offers it too', async () => {
    const pre = { ...EP, id: 'pre_fixture', defend: { setId: 'check_set', stage: 'pre' } };
    await finished(pre, { ...SET, title: 'Start check', stage: 'pre' });
    open(pre);
    $('.epr-see-result').click();
    assert.equal($('.tri-score').textContent, `${globals().aw_pre_percent}%`);
    assert.match($('.tri-kept').textContent, /It rushes you\./);
});

test('it sits beside End the episode while the ending is held', async () => {
    await finished();
    window.endingCheck = { isCa: () => true, caHeld: () => true, hasHeld: () => true, heldLabel: () => 'End the episode', endHeld() {} };
    try {
        open();
        assert.ok($('.epr-finished .epr-see-result'));
        assert.ok($('.epr-finished .epr-end-episode'));
    } finally { delete window.endingCheck; }
});

test('closing the review leaves focus on the finished panel', async () => {
    await finished();
    open();
    $('.epr-see-result').focus();
    $('.epr-see-result').click();
    cur().requestClose();
    await new Promise((r) => setTimeout(r, 50));
    const at = document.activeElement;
    assert.ok(at === $('.epr-see-result') || at === $('.epr-finished h2'), `focus on ${at?.tagName}.${at?.className}`);
});
