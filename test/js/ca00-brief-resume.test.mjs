// ENG-10: the brief-only episode. The multi-card brief (strings.briefCards), the completion
// global (awarenessEpisode.doneGlobal) and the once-per-learner gate (oncePerLearner), on the real
// runner, starter and episode model in a jsdom document. The step strip is a stub.
// Run with: node --test test/js/social-episode-brief-cards.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'social-episode-brief-'));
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

window.eventDispatcher = { emit() {} };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};
window.gameAlert = () => {};

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { EpisodeRunnerMinigame } = await load('minigames/episode-runner/episode-runner-minigame.js');
const { startEpisodeRunner } = await load('systems/episode-starter.js');
const M = await load('minigames/episode-runner/episode-model.js');
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });
FW.registerScene('episode-runner', EpisodeRunnerMinigame);

// ── fixtures ─────────────────────────────────────────────────────────────────
const CARDS = [
    { heading: 'How this works', text: 'First paragraph.\n\nSecond paragraph.' },
    { text: 'A card with no heading.' },
    { heading: 'What we record', text: 'Nothing about you is scored here.' }
];
const briefEpisode = (extra = {}) => ({
    id: 'b1_fixture', role: 'general_staff', variant: 'brief', conclusionTaskId: 'finish_brief',
    brand: { name: 'Fixture Foods', logoText: 'FIXTURE', accent: '#2f6f5e' },
    scopeNote: 'Authorised exercise at a fictional company.',
    stages: ['brief'],
    doneGlobal: 'episode_b1_fixture_done', oncePerLearner: true,
    strings: { briefCards: CARDS.map((c) => ({ ...c })), briefDone: 'Got it', alreadySeen: 'Seen this already.' },
    ...extra
});

const writes = [];
const deps = {
    renderStepStrip(container) {
        const node = document.createElement('nav');
        container.appendChild(node);
        return { update() {}, destroy() { node.remove(); } };
    },
    // The real writer, recorded: the value is also stored, as the live writer does.
    write(name, value) { writes.push({ name, value }); window.gameState.globalVariables[name] = value; },
    now: () => 1234
};

function setup(episode, globals = {}) {
    while (FW.currentMinigame) FW.forceCloseMinigame();
    document.body.innerHTML = '';
    writes.length = 0;
    errors.length = 0;
    window.gameState = { globalVariables: { [M.stateKey(episode.id)]: {}, se_awareness_records: {}, ...globals } };
    window.gameScenario = { social: { awarenessEpisode: episode, triageSets: [] } };
    window.mailState = { mailboxes: {}, threads: {}, metrics: {} };
}
const open = (episode) => startEpisodeRunner({ scenarioData: { name: 'Kiosk', minigameData: { episodeId: episode.id } } }, { deps });
const cur = () => FW.currentMinigame;
const text = () => cur().container.querySelector('.epr-body').textContent;
const click = (sel) => {
    const node = cur().container.querySelector(sel);
    assert.ok(node, `no ${sel} in: ${text()}`);
    node.click();
};
const has = (sel) => !!cur().container.querySelector(sel);
const doneWrites = (name = 'episode_b1_fixture_done') => writes.filter((w) => w.name === name);

// ── r1205 m1/m2: resume position, read-on-last-card, and single end screen ──────────

const stateOf = (ep) => M.readState(ep, window.gameState.globalVariables[M.stateKey(ep.id)]);

test('r1205 m1: closing partway resumes at the furthest card, not card 1, and is not yet read', () => {
    const ep = briefEpisode();
    setup(ep);
    open(ep);
    click('.epr-next'); // card 2 of 3
    assert.ok(text().includes('Card 2 of 3'));
    FW.forceCloseMinigame();
    open(ep);
    assert.ok(text().includes('Card 2 of 3'), 'reopens on the card last reached');
    assert.equal(stateOf(ep).done.includes('brief'), false, 'not read before the last card');
});

test('r1205 m1: reaching the last card then closing the kiosk counts the brief as read', () => {
    const ep = briefEpisode();
    setup(ep);
    open(ep);
    click('.epr-next');
    click('.epr-next'); // card 3 of 3, the last
    assert.ok(text().includes('Card 3 of 3'));
    FW.forceCloseMinigame(); // the X, without pressing Got it
    assert.deepEqual(stateOf(ep).done, ['brief'], 'the brief is read after a close on the last card');
    assert.ok(doneWrites().some((w) => w.value === true), 'the done global is written');
});

test('r1205 m2: in a Cyber Aware game world Got it closes the kiosk (single end screen)', () => {
    window.breakEscapeConfig = { missionTitleStyle: 'ca' };
    const ep = briefEpisode();
    setup(ep);
    open(ep);
    click('.epr-next');
    click('.epr-next');
    assert.ok(text().includes('Card 3 of 3'));
    click('.epr-start'); // Got it
    assert.equal(FW.currentMinigame, null, 'the kiosk closes rather than showing a Brief read panel');
    assert.deepEqual(stateOf(ep).done, ['brief']);
    assert.ok(doneWrites().some((w) => w.value === true));
    delete window.breakEscapeConfig;
    assert.deepEqual(errors, []);
});

test('r1205 m2: outside a Cyber Aware world Got it still shows the finished panel (unchanged)', () => {
    const ep = briefEpisode();
    setup(ep);
    open(ep);
    click('.epr-next');
    click('.epr-next');
    click('.epr-start');
    assert.ok(cur(), 'the runner stays open');
    assert.ok(text().includes('You have finished this training'));
});
