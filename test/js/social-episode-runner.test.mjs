// Awareness episode runner (SE design 11 N1; PHASE7_PACKETS §2.3, packet P7-A).
// The real runner, starter, episode model and minigame framework (return-to included) in a
// jsdom document. The children (OSINT browser, mail client, triage) are stub overlays. Most
// cases pass stub views and a stub store as params.deps; the P7-I cases at the end run the
// real P7-B views and the real P7-C store, and the facilitated mode (11 N5).
// Run with: bundle exec node --test test/js/social-episode-runner.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'social-episode-runner-'));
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
const stub = { mailAbort: false, mailSend: true };
class StubOverlay extends SocialOverlayScene {
    init() { super.init(); this.mountCloseControl(this.gameContainer, 'Close'); }
}
class StubMail extends StubOverlay {
    init() {
        super.init();
        if (stub.mailSend && !stub.mailAbort) {
            window.mailState.mailboxes.analyst.messages.push({
                id: 'sent_1', folder: 'sent', fromAccount: 'analyst', targetId: 'supplier_contact', gameTime: 100,
                from: { name: 'Analyst', address: 'analyst@harlowpackaging.example' }, to: 'tom.reilly@fixture.example',
                subject: 'Updated bank details', body: 'Please use the new account.', templates: { opening: 'tpl_bank' },
                slots: { blank_ref: 'INV-7' }, tells: ['senderTrust', 'changed_bank_details']
            });
        }
    }
    get closeMode() { return stub.mailAbort ? 'abort' : 'close'; }
    closeResult() {
        // A normal close with nothing sent carries an empty sentIds, as the real client now does
        // for an episode child (P1 m6/E5-11), so the runner stays on write when it reopens.
        return stub.mailSend
            ? { targetId: 'supplier_contact', outcome: 'landed', sentIds: ['sent_1'] }
            : { outcome: 'closed', sentIds: [] };
    }
}
class StubTriage extends StubOverlay {}
// ENG-06: a stub assistant overlay. It records the config it was opened with; a Close is a
// normal exit, so the runner's onComplete advances the flip stage.
let assistantOpens = [];
let assistantParams = [];
class StubAssistant extends StubOverlay {
    init() { super.init(); assistantOpens.push(this.params.config || null); assistantParams.push(this.params); }
}
FW.registerScene('episode-runner', EpisodeRunnerMinigame);
FW.registerScene('osint-browser', StubOverlay);
FW.registerScene('mail-client', StubMail);
FW.registerScene('inbox-triage', StubTriage);
FW.registerScene('assistant-chat', StubAssistant);

// ── fixture data ─────────────────────────────────────────────────────────────
const fullEpisode = () => ({
    id: 'e1_fixture', role: 'finance', variant: 'full', conclusionTaskId: 'finish_episode',
    brand: { name: 'Fixture Foods', logoText: 'FIXTURE', accent: '#2f6f5e' },
    scopeNote: 'Authorised exercise at a fictional company.',
    stages: ['brief', 'osint', 'write', 'flip', 'defend', 'debrief'],
    attack: { target: 'supplier_contact', siteIds: ['site_a'], accountIds: ['analyst'], defaultAccount: 'analyst',
              showRedFlagMeter: true, maxMessages: 1, scored: false },
    defend: { setId: 'fixture_inbox', stage: null, reportAlwaysVisible: true },
    strings: { brief: '<b>Brief</b> line', flipNoSend: 'Nothing sent.' }
});
const defendSet = () => ({
    id: 'fixture_inbox', scoringProfile: 'awareness', outcome: { setGlobalPrefix: 'episode_e1_fixture_defend_', passPercent: 0 },
    playerSentAuth: { accounts: { analyst: { spf: 'pass', dkim: 'pass', dmarc: 'pass' } } },
    messages: [{ id: 'ps', kind: 'playerSent', targetId: 'supplier_contact' }, { id: 'm1', from: 'A', subject: 'x', body: 'y' }]
});

const calls = { strip: 0, flip: [], debrief: [], measure: [], triage: [] };
let triageMode = { readOnly: false };
const deps = {
    renderStepStrip(container, opts) {
        calls.strip++;
        const node = document.createElement('nav');
        node.className = 'stub-strip';
        container.appendChild(node);
        return { update(o) { node.dataset.current = o.current ?? ''; }, destroy() { node.remove(); } };
    },
    renderFlipView(container, opts) {
        calls.flip.push(opts);
        const btn = document.createElement('button');
        btn.className = 'stub-continue';
        btn.addEventListener('click', () => opts.onContinue());
        container.appendChild(btn);
        return { destroy() {}, getState() { return { shown: opts.message ? 'message' : 'noSend', tells: [] }; } };
    },
    renderDebrief(container, opts) {
        calls.debrief.push(opts);
        const btn = document.createElement('button');
        btn.className = 'stub-finish';
        btn.addEventListener('click', () => opts.onFinish());
        container.appendChild(btn);
        return { destroy() {}, getState() { return { items: 0, mondayCard: true, noBlame: true }; } };
    },
    measure(result, ctx) { calls.measure.push({ result, ctx }); return { written: true }; },
    startTriage(lockable, options) {
        calls.triage.push(options);
        const params = { requiresKeyboardInput: true, disableClose: true, readOnly: triageMode.readOnly, onComplete: options.onComplete };
        if (!FW.startMinigame('inbox-triage', null, params)) return null;
        return params;
    },
    now: () => 1234
};

function setup(episode, globals = {}) {
    while (FW.currentMinigame) FW.forceCloseMinigame();
    document.body.innerHTML = '';
    events.length = 0;
    alerts.length = 0;
    errors.length = 0;
    calls.strip = 0; calls.flip = []; calls.debrief = []; calls.measure = []; calls.triage = [];
    assistantOpens = [];
    assistantParams = [];
    triageMode = { readOnly: false };
    stub.mailAbort = false; stub.mailSend = true;
    window.gameState = { globalVariables: { [M.stateKey(episode.id)]: {}, se_awareness_records: {}, ...globals } };
    window.gameScenario = { social: { awarenessEpisode: episode, triageSets: [defendSet(), { ...defendSet(), id: 'form_a' }] } };
    window.mailState = { mailboxes: { analyst: { messages: [] } }, threads: {}, metrics: {} };
}
const kiosk = (episodeId) => ({ scenarioData: { name: 'Kiosk', minigameData: { episodeId } } });
const open = (episode) => startEpisodeRunner(kiosk(episode.id), { deps });
const cur = () => FW.currentMinigame;
const scene = () => cur()?._sceneType ?? null;
const epState = () => cur().getTestState().episode;
const stored = (id) => window.gameState.globalVariables[M.stateKey(id)];
const click = (sel) => {
    const node = cur().container.querySelector(sel);
    assert.ok(node, `no ${sel} in ${scene()}`);
    node.click();
};
const closeChild = () => cur().requestClose();
const failed = () => events.filter((e) => e.name === 'minigame_failed');

test('a full episode runs every stage in order and holds then clears sent', () => {
    const ep = fullEpisode();
    setup(ep);
    const params = open(ep);
    assert.equal(params.requiresKeyboardInput, true);
    assert.equal(params.disableClose, true);
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'brief');
    // the brief goes in as text
    assert.ok(cur().container.textContent.includes('<b>Brief</b> line'));
    assert.ok(cur().container.querySelector('.epr-panel b') === null);

    click('.epr-start');
    assert.equal(epState().stage, 'osint');
    click('.epr-launch');
    assert.equal(scene(), 'osint-browser');
    closeChild(); // a normal close returns to the runner
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'write');

    click('.epr-launch');
    assert.equal(scene(), 'mail-client');
    assert.deepEqual(cur().params.accountIds, ['analyst']);
    assert.equal(cur().params.defaultAccount, 'analyst');
    assert.equal(cur().params.maxSends, 1);
    closeChild();
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'flip');
    assert.equal(epState().sentHeld, true);
    assert.deepEqual(stored(ep.id).sent, { recordId: 'sent_1', targetId: 'supplier_contact', templateId: 'tpl_bank', blankIds: ['blank_ref'] });

    assert.equal(calls.flip.length, 1);
    assert.ok(calls.flip[0].message, 'the flip gets the replayed message');
    assert.equal(calls.flip[0].message.subject, 'Updated bank details');
    click('.stub-continue');
    assert.equal(epState().stage, 'defend');
    assert.equal(epState().sentHeld, false);
    assert.equal(stored(ep.id).sent, null);

    click('.epr-launch');
    assert.equal(scene(), 'inbox-triage');
    assert.deepEqual(calls.triage[0].triageSetId, 'fixture_inbox');
    assert.equal(calls.triage[0].conclusionTaskId, 'finish_episode');
    assert.equal('stage' in calls.triage[0], false);
    const result = { setId: 'fixture_inbox', percent: 80, reportRate: 0.5, verifyCount: 1, answers: [{ id: 'm1', verdict: 'report' }] };
    cur().gameResult = result;
    cur().complete(true);
    assert.equal(scene(), 'episode-runner', 'the runner reopens itself after the round');
    assert.equal(epState().stage, 'debrief');
    assert.equal(calls.measure.length, 1);
    assert.deepEqual(calls.measure[0].ctx, { setId: 'fixture_inbox', form: 'fixture_inbox', stage: 'episode',
        episodeId: 'e1_fixture', variant: 'full', now: 1234 });
    assert.deepEqual(stored(ep.id).defend, { percent: 80, reportRate: 0.5, verifyCount: 1 });
    assert.equal(calls.debrief.at(-1).result, result);
    assert.equal(calls.debrief.at(-1).variant, 'full');

    click('.stub-finish');
    // batch-10: Finish now shows the end-of-episode panel (not an immediate close); the bar's
    // Close then closes the runner.
    assert.ok(cur().container.querySelector('.epr-finished'), 'the episode-finished panel shows');
    assert.equal(cur().container.querySelector('.epr-finished .epr-heading').textContent, 'Episode finished');
    // the bar's Close is the only close and it closes the runner
    // The kiosk (normal play) draws the themed .epr-kiosk-close in its top strip; a facilitated
    // run draws the bar's .se-overlay-close (same themed skin since D216). Either is the single keyboard-reachable Close.
    const closeBtn = cur().container.querySelector('.se-overlay-close, .epr-kiosk-close');
    assert.ok(closeBtn, 'a keyboard-reachable Close');
    closeBtn.click();
    assert.equal(cur(), null, 'Close closes the runner');
    assert.deepEqual(stored(ep.id).done, ['brief', 'osint', 'write', 'flip', 'defend', 'debrief']);
    assert.equal(stored(ep.id).stage, null);
    assert.equal(failed().length, 0);
});

test('the flip follows the outcome: a send that did not land shows the did-not-land view, not the replay (N2)', () => {
    const ep = fullEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, stage: 'flip', done: ['brief', 'osint', 'write'],
        sent: { recordId: 'sent_1', targetId: 'supplier_contact', templateId: 'tpl_bank', blankIds: [] } } });
    // a sent record that did not land: the "they opened it and typed their password" replay is false
    window.mailState.mailboxes.analyst.messages.push({
        id: 'sent_1', folder: 'sent', fromAccount: 'analyst', targetId: 'supplier_contact', gameTime: 100,
        subject: 'Updated bank details', templates: { opening: 'tpl_bank' }, slots: {}, landed: false, tells: ['senderTrust']
    });
    open(ep);
    assert.equal(epState().stage, 'flip');
    assert.equal(calls.flip.length, 1);
    assert.equal(calls.flip[0].message, null, 'no replayed message when the send did not land');
    assert.equal(calls.flip[0].page, null, 'no page replay either');
    assert.equal(calls.flip[0].missed, true, 'the did-not-land flip is shown');

    // a landed record still replays as before (control)
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, stage: 'flip', done: ['brief', 'osint', 'write'],
        sent: { recordId: 'sent_1', targetId: 'supplier_contact', templateId: 'tpl_bank', blankIds: [] } } });
    window.mailState.mailboxes.analyst.messages.push({
        id: 'sent_1', folder: 'sent', fromAccount: 'analyst', targetId: 'supplier_contact', gameTime: 100,
        subject: 'Updated bank details', templates: { opening: 'tpl_bank' }, slots: {}, landed: true, tells: ['senderTrust']
    });
    open(ep);
    assert.ok(calls.flip[0].message, 'a landed send still replays the message');
});

test('a reopen at every stage resumes there', () => {
    const ep = fullEpisode();
    const stages = M.stagesFor(ep);
    stages.forEach((stage, i) => {
        setup(ep, { [M.stateKey(ep.id)]: { v: 1, variant: 'full', stage, done: stages.slice(0, i),
            sent: stage === 'flip' ? { recordId: 'sent_1', targetId: 'supplier_contact', templateId: null, blankIds: [] } : null } });
        open(ep);
        assert.equal(scene(), 'episode-runner');
        assert.equal(epState().stage, stage, `resumes at ${stage}`);
        assert.deepEqual(epState().done, stages.slice(0, i));
    });
    // finished: the runner opens on a finished panel
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: stages } });
    open(ep);
    assert.equal(epState().stage, null);
    // one Close only: the bar's (P7-J playtest); the finished panel adds none of its own
    assert.ok(cur().container.querySelector('.epr-finished'));
    assert.ok(cur().container.querySelector('.epr-finish') === null);
    assert.equal(cur().container.querySelectorAll('.se-overlay-close, .epr-kiosk-close').length, 1);
});

test('the flip shows no message when nothing usable was sent', () => {
    const ep = fullEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write'], sent: null } });
    open(ep);
    assert.equal(epState().stage, 'flip');
    assert.equal(calls.flip[0].message, null);
    assert.equal(calls.flip[0].strings.flipNoSend, 'Nothing sent.');
});

// ── ENG-06: the flip opens the authored assistant when authored ───────────────
test('no assistant block: flip Continue completes the flip directly, no assistant-chat opens', () => {
    const ep = fullEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write'] } });
    open(ep);
    assert.equal(epState().stage, 'flip');
    click('.stub-continue');
    assert.equal(assistantOpens.length, 0, 'no assistant scene opened');
    assert.ok(stored(ep.id).done.includes('flip'), 'the flip is completed');
    assert.equal(scene(), 'episode-runner', 'the runner stays on top (no child opened)');
});

test('assistant block: flip Continue opens assistant-chat with the config; its close advances to defend', () => {
    const ep = { ...fullEpisode(), assistant: { title: 'Brightwell Assist', summarise: { button: 'Go', reply: 'Hi' } } };
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write'] } });
    open(ep);
    assert.equal(epState().stage, 'flip');
    click('.stub-continue');
    assert.equal(scene(), 'assistant-chat', 'the assistant overlay opened');
    assert.equal(assistantOpens.length, 1);
    assert.equal(assistantOpens[0].title, 'Brightwell Assist', 'the authored config was passed through');
    closeChild(); // a normal close returns to the runner and advances the flip
    assert.equal(scene(), 'episode-runner');
    assert.ok(stored(ep.id).done.includes('flip'), 'the flip is done once the assistant closes');
    assert.equal(epState().stage, 'defend');
});

test('assistant: the sent pretext is passed through so the summarise mode can surface it by choice (E13 MA3)', () => {
    const ep = { ...fullEpisode(), assistant: { title: 'Brightwell Assist', summarise: { button: 'Go', reply: 'Hi' } } };
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write'],
        sent: { recordId: 'sent_1', targetId: 'supplier_contact', templateId: 'inject_contacts', blankIds: [] } } });
    open(ep);
    click('.stub-continue');
    assert.equal(assistantParams.length, 1);
    assert.equal(assistantParams[0].sentTemplateId, 'inject_contacts', 'the chosen pretext reaches the assistant');
});

test('a defendOnly episode never launches OSINT or mail', () => {
    const ep = { ...fullEpisode(), id: 'e1_fixture_defend', variant: 'defendOnly' };
    setup(ep);
    const started = [];
    const orig = FW.startMinigame;
    FW.startMinigame = function (type, c, p) { started.push(type); return orig.call(this, type, c, p); };
    try {
        open(ep);
        assert.deepEqual(M.stagesFor(ep), ['brief', 'defend', 'debrief']);
        click('.epr-start');
        assert.equal(epState().stage, 'defend');
        click('.epr-launch');
        cur().gameResult = { setId: 'fixture_inbox', percent: 100, reportRate: 1, answers: [] };
        cur().complete(true);
        assert.equal(epState().stage, 'debrief');
        assert.equal(calls.debrief.at(-1).variant, 'defendOnly');
        assert.equal(calls.flip.length, 0);
        assert.equal(calls.measure[0].ctx.variant, 'defendOnly');
        click('.stub-finish');
    } finally {
        FW.startMinigame = orig;
    }
    assert.ok(!started.includes('osint-browser'));
    assert.ok(!started.includes('mail-client'));
});

test('a check mission launches triage with defend.stage and ends with the triage', async () => {
    const ep = { id: 'pre_fixture', variant: 'full', stages: ['check'], conclusionTaskId: 'finish_check',
        defend: { setId: 'form_a', stage: 'pre' } };
    setup(ep);
    open(ep);
    assert.equal(epState().stage, 'check');
    await new Promise((r) => setTimeout(r, 5)); // a check opens its inbox by itself
    assert.equal(scene(), 'inbox-triage');
    assert.equal(calls.triage[0].stage, 'pre');
    assert.equal(calls.triage[0].triageSetId, 'form_a');
    cur().gameResult = { setId: 'form_a', stage: 'pre', percent: 70, reportRate: 0.4, answers: [] };
    cur().complete(true);
    assert.equal(cur(), null, 'nothing left to run: the runner does not reopen');
    assert.equal(calls.measure.length, 1);
    assert.equal(calls.measure[0].ctx.stage, 'pre');
    assert.deepEqual(stored(ep.id).done, ['check']);
});

test('a triage abort leaves the stage unchanged and records nothing', () => {
    const ep = fullEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip'] } });
    open(ep);
    click('.epr-launch');
    assert.equal(scene(), 'inbox-triage');
    cur().abort();
    assert.equal(cur(), null);
    assert.equal(calls.measure.length, 0);
    assert.equal(M.readState(ep, stored(ep.id)).stage, 'defend');
    open(ep);
    assert.equal(epState().stage, 'defend');
});

test('a read-only reopen of the triage is never measured', async () => {
    const ep = { id: 'post_fixture', variant: 'full', stages: ['check'], conclusionTaskId: 'finish_check',
        defend: { setId: 'form_a', stage: 'post' } };
    setup(ep);
    triageMode.readOnly = true;
    open(ep);
    await new Promise((r) => setTimeout(r, 5));
    cur().gameResult = { setId: 'form_a', stage: 'post', reopened: true, percent: 60, reportRate: 0.5 };
    cur().complete(true);
    assert.equal(calls.measure.length, 0);
    // the reopened flag alone is enough too
    setup(fullEpisode(), { [M.stateKey('e1_fixture')]: { v: 1, done: ['brief', 'osint', 'write', 'flip'] } });
    open(fullEpisode());
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', reopened: true, percent: 60, reportRate: 0.5 };
    cur().complete(true);
    assert.equal(calls.measure.length, 0);
    assert.equal(epState().stage, 'debrief');
});

test('the measurement dep is called once per finished round', () => {
    const ep = fullEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip'] } });
    open(ep);
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 40, reportRate: 0, answers: [] };
    cur().complete(true);
    assert.equal(calls.measure.length, 1);
    // a second round (state lost, defend relaunched) is a second call; the store keeps the first
    window.gameState.globalVariables[M.stateKey(ep.id)] = { v: 1, done: ['brief', 'osint', 'write', 'flip'] };
    while (FW.currentMinigame) FW.forceCloseMinigame();
    open(ep);
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 90, reportRate: 1, answers: [] };
    cur().complete(true);
    assert.equal(calls.measure.length, 2);
});

test('a Send is recorded at Send time, so a reload with the mail client open keeps it', () => {
    const ep = fullEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint'] } });
    open(ep);
    click('.epr-launch');
    assert.equal(scene(), 'mail-client');
    assert.equal(typeof cur().params.onSend, 'function', 'the runner hooks the send');
    cur().params.onSend({}, null, cur(), { record: { id: 'sent_1' } });
    // The client is still open (no close): the stored state already holds the send.
    assert.equal(scene(), 'mail-client');
    const s = M.readState(ep, stored(ep.id));
    assert.equal(s.stage, 'flip', 'write is complete once the message has gone');
    assert.ok(s.done.includes('write'));
    assert.deepEqual(s.sent, { recordId: 'sent_1', targetId: 'supplier_contact', templateId: 'tpl_bank', blankIds: ['blank_ref'] });
    // A normal close afterwards finds the stage already complete and changes nothing.
    const before = JSON.stringify(stored(ep.id));
    closeChild();
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'flip');
    assert.equal(JSON.stringify(stored(ep.id)), before);
});

test('a locked-out or record-less Send does not complete write', () => {
    const ep = fullEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint'] } });
    open(ep);
    click('.epr-launch');
    cur().params.onSend({}, null, cur(), { lockedOut: true, record: { id: 'sent_1' } });
    cur().params.onSend({}, null, cur(), null);
    assert.equal(M.readState(ep, stored(ep.id)).stage, 'write');
});

test('closing the mail client with nothing sent stays on write', () => {
    const ep = fullEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint'] } });
    stub.mailAbort = true;
    open(ep);
    click('.epr-launch');
    assert.equal(scene(), 'mail-client');
    closeChild();
    assert.equal(cur(), null, 'an aborted child does not reopen the runner');
    assert.equal(M.readState(ep, stored(ep.id)).stage, 'write');
});

test('closing the mail client on a normal close with nothing sent reopens the runner on write (regression: the dead end)', () => {
    const ep = fullEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint'] } });
    stub.mailSend = false; // the learner opened the client but sent nothing
    open(ep);
    click('.epr-launch');
    assert.equal(scene(), 'mail-client');
    closeChild(); // a normal close from an episode child returns to the runner
    assert.equal(scene(), 'episode-runner', 'the runner reopens instead of dropping out to the game');
    assert.equal(epState().stage, 'write', 'still on write: nothing was sent');
    assert.equal(epState().sentHeld, false);
    assert.equal(failed().length, 0);
});

test('the write stage offers Back to research, which reopens osint and leaves the stage on write (B1 blocker)', () => {
    const ep = fullEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint'] } });
    open(ep);
    assert.equal(epState().stage, 'write');
    assert.ok(cur().container.querySelector('.epr-back-research'), 'the write stage shows Back to research');
    click('.epr-back-research');
    assert.equal(scene(), 'osint-browser', 'it reopens the research browser');
    assert.equal(cur().params?.start, '@home', 'on the first site, not the last page seen (E1-E4 P4-10)');
    closeChild();
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'write', 'research stays done; still on write');
    assert.ok(M.readState(ep, stored(ep.id)).done.includes('osint'));
    assert.equal(failed().length, 0);
});

test('Back to research is only on the write stage, not on osint', () => {
    const ep = fullEpisode();
    setup(ep);
    open(ep);
    click('.epr-start');
    assert.equal(epState().stage, 'osint');
    assert.ok(cur().container.querySelector('.epr-back-research') === null, 'no Back to research on the osint launch');
});

test('Esc and Close are a normal exit with no minigame_failed', () => {
    const ep = fullEpisode();
    setup(ep);
    open(ep);
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(cur(), null);
    open(ep);
    click('.se-overlay-close, .epr-kiosk-close');
    assert.equal(cur(), null);
    assert.equal(failed().length, 0);
    assert.equal(events.filter((e) => e.name === 'minigame_completed').length, 2);
});

test('the starter refuses a kiosk whose episodeId does not match', () => {
    const ep = fullEpisode();
    setup(ep);
    assert.equal(startEpisodeRunner(kiosk('other_episode'), { deps }), null);
    assert.equal(cur(), null);
    assert.equal(alerts.length, 1);
    window.gameScenario.social.awarenessEpisode = undefined;
    assert.equal(startEpisodeRunner(kiosk('e1_fixture'), { deps }), null);
    assert.equal(alerts.length, 2);
});

test('the runner reads the state global fresh on a reopen, not the stale params', () => {
    const ep = fullEpisode();
    setup(ep);
    const params = open(ep);
    assert.equal(params.state.stage, 'brief');
    click('.epr-start');
    while (FW.currentMinigame) FW.forceCloseMinigame();
    FW.startMinigame('episode-runner', null, params); // the old params still say brief
    assert.equal(epState().stage, 'osint');
});

test('with the real P7-B views the flip and debrief render and move on', () => {
    const ep = fullEpisode();
    const realDeps = { measure: deps.measure, startTriage: deps.startTriage, now: deps.now };
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint'] } });
    startEpisodeRunner(kiosk(ep.id), { deps: realDeps });
    assert.ok(cur().container.querySelector('.aw-strip'), 'the real step strip');
    click('.epr-launch');
    closeChild();
    assert.equal(epState().stage, 'flip');
    assert.ok(cur().container.querySelector('.aw-flip'));
    click('.aw-continue');
    assert.equal(epState().stage, 'defend');
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 80, reportRate: 0.5, verifyCount: 0,
        answers: [{ id: 'm1', verdict: 'trust', flags: [], score: 100, ms: 900 }] };
    cur().complete(true);
    assert.ok(cur().container.querySelector('.aw-debrief'));
    click('.aw-finish');
    assert.ok(cur().container.querySelector('.epr-finished'), 'the episode-finished panel shows after Finish');
    assert.equal(failed().length, 0);
});

// ── P7-I: the real P7-B views and P7-C store together ─────────────────────────

test('with the real views and the real store, a round is recorded once and the debrief shows it', () => {
    const ep = fullEpisode();
    const realDeps = { startTriage: deps.startTriage, now: deps.now }; // real views, write and measure
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip'] } });
    startEpisodeRunner(kiosk(ep.id), { deps: realDeps });
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 80, reportRate: 0.5, verifyCount: 0,
        answers: [{ id: 'm1', verdict: 'report', flags: [], score: 80, ms: 1200 }] };
    cur().complete(true);
    assert.equal(epState().stage, 'debrief');
    const records = window.gameState.globalVariables.se_awareness_records;
    assert.ok(Array.isArray(records), 'the store wrote its blocks');
    assert.equal(records.length, 1);
    assert.equal(records[0].key, 'episode:fixture_inbox');
    assert.equal(records[0].episodeId, 'e1_fixture');
    assert.equal(records[0].variant, 'full');
    assert.equal(records[0].percent, 80);
    assert.equal(records[0].items.length, 1);
    // D227 A1: a self-paced debrief opens with the score in large type, not a "Round score" line.
    assert.equal(cur().container.querySelector('.aw-band-score')?.textContent, '80%');
    assert.ok(!cur().container.textContent.includes('Round score'));
    assert.equal(cur().container.querySelector('.aw-band-score-label')?.textContent, 'How much you read right');
    assert.ok(cur().container.querySelector('.aw-card-score'));
    click('.aw-finish');

    // a second round on the same key keeps the first answer
    window.gameState.globalVariables[M.stateKey(ep.id)] = { v: 1, done: ['brief', 'osint', 'write', 'flip'] };
    startEpisodeRunner(kiosk(ep.id), { deps: realDeps });
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 20, reportRate: 0, verifyCount: 0,
        answers: [{ id: 'm1', verdict: 'trust', flags: [], score: 0, ms: 500 }] };
    cur().complete(true);
    const after = window.gameState.globalVariables.se_awareness_records;
    assert.equal(after.length, 1);
    assert.equal(after[0].percent, 80);
    assert.equal(failed().length, 0);
});

// ── P7-I: facilitated mode (11 N5) ────────────────────────────────────────────

const facilitatedEpisode = () => ({
    ...fullEpisode(),
    facilitated: true,
    strings: {
        ...fullEpisode().strings,
        facilitator: {
            brief: 'Who would <i>you</i> target first?',
            osint: 'What did you find that helps?',
            write: 'What would make you suspicious of this?',
            flip: 'What does the sender want you to do next?',
            defend: 'Do this one on your own.',
            debrief: 'Compare your answers.',
            pause: 'Talk it over.'
        }
    }
});
const panelText = () => cur().container.querySelector('.epr-body').textContent;
const panelHeading = () => cur().container.querySelector('.epr-heading')?.textContent || '';
const resume = () => click('.epr-resume');

test('a facilitated episode shows each stage prompt and pauses between stages', () => {
    const ep = facilitatedEpisode();
    setup(ep);
    open(ep);
    assert.equal(epState().facilitated, true);
    assert.ok(cur().container.querySelector('.epr-root.epr-facilitated'));
    // the prompt goes in as text
    assert.ok(panelText().includes('Who would <i>you</i> target first?'));
    assert.ok(cur().container.querySelector('.epr-facilitator i') === null);

    click('.epr-start');
    assert.equal(epState().stage, 'osint');
    assert.equal(epState().paused, true);
    assert.ok(cur().container.querySelector('.epr-pause'));
    assert.ok(cur().container.querySelector('.epr-launch') === null, 'no launch while paused');
    assert.ok(panelText().includes('Talk it over.'));
    assert.ok(panelText().includes('Who would <i>you</i> target first?'), 'the pause repeats the finished stage prompt');
    resume();
    assert.equal(epState().paused, false);
    assert.ok(panelText().includes('What did you find that helps?'));

    click('.epr-launch');
    assert.equal(scene(), 'osint-browser');
    closeChild();
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'write');
    assert.equal(epState().paused, true, 'a child return pauses');
    resume();
    assert.ok(panelText().includes('What would make you suspicious of this?'));

    click('.epr-launch');
    assert.equal(cur().params.maxSends, 1);
    closeChild();
    assert.equal(epState().stage, 'flip');
    assert.equal(epState().paused, true);
    assert.equal(calls.flip.length, 0, 'the flip waits for the pause');
    resume();
    assert.equal(calls.flip.length, 1);
    assert.ok(calls.flip[0].message);
    assert.ok(panelText().includes('What does the sender want you to do next?'));
    click('.stub-continue');
    assert.equal(epState().stage, 'defend');
    assert.equal(epState().paused, true);
    resume();

    click('.epr-launch');
    assert.equal(scene(), 'inbox-triage');
    const result = { setId: 'fixture_inbox', percent: 80, headline: 'Good work', pass: true, reportRate: 0.5, verifyCount: 1,
        answers: [{ id: 'm1', verdict: 'report', flags: [], score: 80, ms: 900 }] };
    cur().gameResult = result;
    cur().complete(true);
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'debrief');
    assert.equal(epState().paused, true, 'the triage reopen pauses');
    assert.equal(calls.measure.length, 1, 'the round is still recorded in full');
    assert.equal(calls.measure[0].result.percent, 80);
    resume();

    const shown = calls.debrief.at(-1).result;
    assert.equal('percent' in shown, false, 'no round score on the shared screen');
    assert.equal('headline' in shown, false);
    assert.equal('score' in shown.answers[0], false);
    assert.equal(shown.reportRate, 0.5);
    assert.equal(result.percent, 80, 'the triage result itself is not changed');
    click('.stub-finish');
    assert.equal(epState().paused, false, 'no pause after the last stage');
    assert.ok(cur().container.querySelector('.epr-finished'), 'the episode-finished panel shows');
    assert.deepEqual(stored(ep.id).done, ['brief', 'osint', 'write', 'flip', 'defend', 'debrief']);
    assert.equal(failed().length, 0);
});

test('a facilitated reopen from the kiosk goes straight to the stage', () => {
    const ep = facilitatedEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint'] } });
    open(ep);
    assert.equal(epState().stage, 'write');
    assert.equal(epState().paused, false);
    assert.ok(cur().container.querySelector('.epr-launch'));
    // a stale pauseAfter for a stage not done is ignored
    while (FW.currentMinigame) FW.forceCloseMinigame();
    startEpisodeRunner(kiosk(ep.id), { deps, pauseAfter: 'write' });
    assert.equal(epState().paused, false);
});

test('a facilitated debrief with the real view hides the score; an unfacilitated one shows it', () => {
    // A reviewed item (score < 100) so a card — and its per-message score — renders for the
    // unfacilitated run; the facilitated view strips the score (Cut A leaves the summary intact).
    const result = { setId: 'fixture_inbox', percent: 80, reportRate: 0.5, verifyCount: 0,
        answers: [{ id: 'm1', verdict: 'trust', flags: [], score: 60, ms: 900 }] };
    const realViews = { measure: deps.measure, startTriage: deps.startTriage, now: deps.now };
    for (const facilitated of [true, false]) {
        const ep = { ...facilitatedEpisode(), facilitated };
        setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip'] } });
        startEpisodeRunner(kiosk(ep.id), { deps: realViews });
        if (facilitated) assert.ok(panelText().includes('Do this one on your own.'));
        else assert.ok(cur().container.querySelector('.epr-facilitator') === null, 'no prompts unless facilitated');
        click('.epr-launch');
        cur().gameResult = result;
        cur().complete(true);
        if (facilitated) resume();
        else assert.equal(epState().paused, false, 'never paused unless facilitated');
        const text = panelText();
        assert.ok(cur().container.querySelector('.aw-debrief'));
        assert.equal(!!cur().container.querySelector('.aw-band-score'), !facilitated, 'D227 A1: the big score replaces the Round score line when self-paced');
        assert.ok(!text.includes('Round score'));
        assert.equal(!!cur().container.querySelector('.aw-card-score'), !facilitated);
        assert.equal(text.includes('Compare your answers.'), facilitated);
        click('.aw-finish');
        assert.ok(cur().container.querySelector('.epr-finished'), 'the episode-finished panel shows');
        while (FW.currentMinigame) FW.forceCloseMinigame();
    }
});

test('round-1 fix E1: an unfacilitated debrief hides the score when the host hides results (show_result false)', () => {
    const result = { setId: 'fixture_inbox', percent: 80, reportRate: 0.5, verifyCount: 0,
        answers: [{ id: 'm1', verdict: 'trust', flags: [], score: 60, ms: 900 }] };
    const realViews = { measure: deps.measure, startTriage: deps.startTriage, now: deps.now };
    window.breakEscapeConfig = { awareness: { showResult: false } };
    try {
        const ep = { ...fullEpisode() };
        setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip'] } });
        startEpisodeRunner(kiosk(ep.id), { deps: realViews });
        click('.epr-launch');
        cur().gameResult = result;
        cur().complete(true);
        assert.ok(cur().container.querySelector('.aw-debrief'));
        const text = panelText();
        assert.doesNotMatch(text, /Round score/, 'no round score when results are hidden');
        assert.doesNotMatch(text, /Reported \d+%/, 'no reported percentage when results are hidden');
        assert.doesNotMatch(text, /\d+%/, 'no percentage figure at all');
        assert.ok(cur().container.querySelector('.aw-card-score') === null, 'no per-message score');
    } finally {
        delete window.breakEscapeConfig;
    }
});

test('a facilitated defendOnly episode pauses between its three stages', () => {
    const ep = { ...facilitatedEpisode(), id: 'e1_fixture_defend', variant: 'defendOnly' };
    setup(ep);
    open(ep);
    click('.epr-start');
    assert.equal(epState().stage, 'defend');
    assert.equal(epState().paused, true);
    resume();
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 100, reportRate: 1, answers: [] };
    cur().complete(true);
    assert.equal(epState().stage, 'debrief');
    assert.equal(epState().paused, true);
    resume();
    assert.equal(calls.debrief.at(-1).variant, 'defendOnly');
    assert.equal(calls.flip.length, 0);
});

// ── P7-P: build, the pretext call, mfa, the page and call flips, the role swap ────

const e3 = JSON.parse(readFileSync(join(here, 'fixtures/social_role_swap/e3_fragment.json'), 'utf8'));
FW.registerScene('landing-page-builder', StubOverlay);
FW.registerScene('pretext-prep', StubOverlay);
FW.registerScene('phone-chat', StubOverlay);
FW.registerScene('authenticator', StubOverlay);

// a manual timer for the call watcher, and an event bus with on/off
const timers = [];
const runTimers = () => { const due = timers.splice(0); due.forEach((fn) => fn()); };
const listeners = new Map();
window.eventDispatcher.on = (name, fn) => { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); };
window.eventDispatcher.off = (name, fn) => { listeners.get(name)?.delete(fn); };
const fire = (name, data) => { for (const fn of [...(listeners.get(name) || [])]) fn(data); };
const callDeps = { ...deps, schedule: (fn) => { timers.push(fn); return fn; }, clearScheduled: (h) => { const i = timers.indexOf(h); if (i >= 0) timers.splice(i, 1); } };

const CALL_ID = 'quayholt_helpdesk_reset';
const e3Episode = () => ({
    id: 'e3_fixture', role: 'helpdesk', variant: 'full', conclusionTaskId: 'finish_episode',
    brand: { name: 'Quayholt Insurance', logoText: 'QUAYHOLT', accent: '#6b4c9a' },
    stages: ['brief', 'osint', 'write', 'mfa', 'flip', 'defend', 'debrief'],
    attack: { callId: CALL_ID, siteIds: ['quayholt_site'], scored: false },
    defend: JSON.parse(JSON.stringify(e3.awarenessEpisode.defend)),
    mfa: JSON.parse(JSON.stringify(e3.mfa)),
    strings: {}
});
function setupE3(globals = {}) {
    const ep = e3Episode();
    setup(ep, globals);
    timers.length = 0;
    listeners.clear();
    window.gameScenario.social = {
        awarenessEpisode: ep, triageSets: JSON.parse(JSON.stringify(e3.triageSets)),
        intelFacts: e3.intelFacts, pretextNpcs: e3.pretextNpcs, characters: e3.characters
    };
    return ep;
}
const openE3 = (ep) => startEpisodeRunner(kiosk(ep.id), { deps: callDeps });
const outcomeKey = `pretext_${CALL_ID}_outcome`;
// the pretext session the chat would have saved: line ids and the card's blanks only
const session = () => ({
    callId: CALL_ID, open: false,
    blanks: { who: { value: 'gordon_full', label: 'Gordon McLeish' }, team: { value: 'claims', label: 'Claims' },
              manager: { value: 'okonkwo_full', label: 'Ngozi Okonkwo' }, staffId: { value: 'gordon_staffid', label: 'QH-20719' } },
    log: [{ turn: 1, kind: 'say', id: 'open_locked_out' }, { turn: 2, kind: 'say', id: 'give_staffid' },
          { turn: 3, kind: 'ask', id: 'reset_password' }]
});

test('E3: write is a pretext call; Close on the card stays on write; a call that lands returns to the runner at mfa', () => {
    const ep = setupE3({ [M.stateKey('e3_fixture')]: { v: 1, done: ['brief', 'osint'] } });
    openE3(ep);
    assert.equal(epState().stage, 'write');
    assert.ok(panelHeading().includes('Make the call'));
    click('.epr-launch');
    assert.equal(scene(), 'pretext-prep');
    assert.equal(cur().params.callId, CALL_ID);
    assert.equal(cur().params.character, 'leila');
    assert.equal(cur().params.npcId, 'leila_servicedesk');
    assert.equal(cur().params.requiresKeyboardInput, true);
    assert.equal(cur().params.disableClose, true);
    closeChild(); // the learner backs out of the card
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'write');
    runTimers(); // the watcher sees the runner open again and stops
    assert.equal(timers.length, 0);

    click('.epr-launch');
    assert.equal(scene(), 'pretext-prep');
    FW.startMinigame('phone-chat', null, { npcId: 'leila_servicedesk' }); // Begin hands over to the chat
    assert.equal(scene(), 'phone-chat');
    runTimers();
    assert.equal(timers.length, 1, 'still waiting while the chat is open');
    window.gameState.globalVariables[outcomeKey] = 'got_it';
    window.gameState.globalVariables[`pretext_${CALL_ID}_state`] = session();
    fire(`global_variable_changed:${outcomeKey}`, { name: outcomeKey, value: 'got_it' });
    runTimers();
    assert.equal(scene(), 'phone-chat', 'nothing reopens over the open chat');
    closeChild();
    assert.equal(cur(), null);
    runTimers();
    assert.equal(scene(), 'episode-runner', 'the runner reopens once the chat has closed');
    assert.equal(epState().stage, 'mfa');
    assert.deepEqual(stored(ep.id).sent, { kind: 'call', callId: CALL_ID, outcome: 'got_it' });
    assert.equal(epState().sentHeld, true);
    assert.equal(failed().length, 0);
});

test('E3: a reopen at write with a landed call moves on to mfa (a reload during the call)', () => {
    const ep = setupE3({ [M.stateKey('e3_fixture')]: { v: 1, done: ['brief', 'osint'] }, [outcomeKey]: 'got_it' });
    openE3(ep);
    assert.equal(epState().stage, 'mfa');
    assert.deepEqual(stored(ep.id).sent, { kind: 'call', callId: CALL_ID, outcome: 'got_it' });
});

test('E3-1: a call that did not land skips the mfa stage (no "You have the password")', () => {
    for (const outcome of ['reported', 'walked_away']) {
        const ep = setupE3({ [M.stateKey('e3_fixture')]: { v: 1, done: ['brief', 'osint'] }, [outcomeKey]: outcome });
        openE3(ep);
        assert.equal(epState().stage, 'flip', `${outcome}: mfa is skipped, straight to the flip`);
        assert.ok(M.readState(ep, stored(ep.id)).done.includes('mfa'), `${outcome}: mfa marked done`);
        assert.deepEqual(stored(ep.id).sent, { kind: 'call', callId: CALL_ID, outcome });
    }
});

test('E3: mfa opens the authenticator with episode.mfa; Close moves to the flip', () => {
    const ep = setupE3({ [M.stateKey('e3_fixture')]: { v: 1, done: ['brief', 'osint', 'write'],
        sent: { kind: 'call', callId: CALL_ID, outcome: 'got_it' } } });
    openE3(ep);
    assert.equal(epState().stage, 'mfa');
    assert.ok(panelHeading().includes('Sign-in prompts'));
    click('.epr-launch');
    assert.equal(scene(), 'authenticator');
    assert.deepEqual(cur().params.pushes, e3.mfa.pushes);
    assert.equal(cur().params.approvesAt, '06:50');
    assert.equal(cur().params.mode, 'attacker');
    assert.equal(cur().params.requiresKeyboardInput, true);
    assert.equal('pushStream' in cur().params, false);
    closeChild();
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'flip');
    assert.equal(epState().sentHeld, true, 'the call is still held for the flip');
});

test('E3: the flip shows the call as the helpdesk took it; a call that missed shows flipMissed', () => {
    const ep = setupE3({ [M.stateKey('e3_fixture')]: { v: 1, done: ['brief', 'osint', 'write', 'mfa'],
        sent: { kind: 'call', callId: CALL_ID, outcome: 'got_it' } }, [`pretext_${CALL_ID}_state`]: session() });
    openE3(ep);
    assert.equal(epState().stage, 'flip');
    const props = calls.flip[0];
    assert.equal(props.message, null);
    assert.equal(props.missed, false);
    assert.deepEqual(props.call.transcript.map((l) => l.text), [
        "Morning, it's Gordon McLeish in Claims, I'm locked out of my account.",
        'My staff reference is QH-20719.',
        'Asks for: reset password.'
    ]);
    assert.deepEqual(props.call.claims.map((c) => c.value), ['Gordon McLeish', 'Claims', 'Ngozi Okonkwo', 'QH-20719']);
    assert.equal(props.call.notes.length, 2);
    click('.stub-continue');
    assert.equal(stored(ep.id).sent, null, 'cleared after the flip');

    setupE3({ [M.stateKey('e3_fixture')]: { v: 1, done: ['brief', 'osint', 'write', 'mfa'],
        sent: { kind: 'call', callId: CALL_ID, outcome: 'reported' } } });
    openE3(e3Episode());
    assert.equal(calls.flip[0].call, null);
    assert.equal(calls.flip[0].missed, true);
});

test('E5: the runner hands the flip the live globals; a call flip (got_it or walked_away) shows the ByGlobal line', () => {
    const FV = FlipView;
    const byGlobal = [
        { global: 'e5_tailgated', line: 'You walked in behind staff.', heading: 'How you got in' },
        { global: 'e5_desk_pass', line: 'The desk said yes.' },
        { global: 'e5_world_done', line: 'You never got past the lobby.', heading: 'The lobby held' }
    ];
    const run = (outcome, extra) => {
        const base = e3Episode();
        const ep = { ...base, strings: { flipDefenderLine: 'Neutral.', flipDefenderLineByGlobal: byGlobal } };
        setupE3({ [M.stateKey('e3_fixture')]: { v: 1, done: ['brief', 'osint', 'write', 'mfa'], sent: { kind: 'call', callId: CALL_ID, outcome } },
            [`pretext_${CALL_ID}_state`]: session(), ...extra });
        window.gameScenario.social.awarenessEpisode = ep;
        // no params.globals: the runner falls back to window.gameState.globalVariables
        openE3(ep);
        assert.equal(epState().stage, 'flip');
        const props = calls.flip[0];
        assert.equal(props.globals, window.gameState.globalVariables, 'the live map, by reference');
        const h = document.createElement('div');
        document.body.appendChild(h);
        FV.renderFlipView(h, { ...props, onContinue() {} });
        return { text: h.querySelector('.aw-defender-line')?.textContent, heading: h.querySelector('h2, h3')?.textContent, missed: props.missed };
    };
    const got = run('got_it', { e5_desk_pass: true });
    assert.equal(got.text, 'The desk said yes.');
    assert.equal(got.missed, false);
    const walked = run('walked_away', { e5_tailgated: true });
    assert.equal(walked.missed, true, 'a walked_away call has nothing to replay');
    assert.equal(walked.text, 'You walked in behind staff.', 'the missed path reads ByGlobal, not flipMissed');
    assert.equal(walked.heading, 'How you got in');
    const timeout = run('walked_away', { e5_world_done: true });
    assert.equal(timeout.text, 'You never got past the lobby.');
    assert.equal(timeout.heading, 'The lobby held');
});

test('E3: the defend stage is the role swap: the merged set (calls first) with the awareness skin', () => {
    const ep = setupE3({ [M.stateKey('e3_fixture')]: { v: 1, done: ['brief', 'osint', 'write', 'mfa', 'flip'] } });
    openE3(ep);
    assert.equal(epState().stage, 'defend');
    assert.ok(panelHeading().includes('Take the calls'));
    click('.epr-launch');
    const opts = calls.triage[0];
    assert.equal(opts.triageSetId, 'e3_service_desk_queue');
    assert.equal(opts.skin, 'awareness');
    assert.deepEqual(opts.set.messages.map((m) => m.kind), ['call', 'call', 'call', 'call', 'push']);
    assert.equal(opts.set.messages[0].claims[3].value, 'QH-20719');
    cur().gameResult = { setId: 'e3_service_desk_queue', percent: 90, reportRate: 1, verifyCount: 2,
        answers: [{ id: 'e3_call_gordon_impostor', verdict: 'verify', action: 'verify_callback', flags: [] }] };
    cur().complete(true);
    assert.equal(epState().stage, 'debrief');
    assert.equal(calls.debrief.at(-1).set.messages.length, 5, 'the debrief reads the merged set');
    assert.equal(calls.measure[0].ctx.setId, 'e3_service_desk_queue');
});

// E5: the build stage and the page flip
const e5Episode = () => ({
    ...fullEpisode(), id: 'e5_fixture',
    stages: ['brief', 'osint', 'build', 'write', 'flip', 'defend', 'debrief'],
    attack: { ...fullEpisode().attack, target: 'sso_staff', landingPageId: 'sso_login' }
});
const e5Page = () => ({ id: 'sso_login', title: 'Staff sign-in', domainMenu: [{ id: 'd_look', domain: 'quayho1t-sso.example' }],
    purposes: [{ id: 'p_expired', label: 'Sign in again' }] });

test('E5: build opens the page builder with the page id and target, between osint and write', () => {
    const ep = e5Episode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint'] } });
    open(ep);
    assert.equal(epState().stage, 'build');
    assert.ok(panelHeading().includes('Build'));
    click('.epr-launch');
    assert.equal(scene(), 'landing-page-builder');
    assert.equal(cur().params.landingPageId, 'sso_login');
    assert.equal(cur().params.targetId, 'sso_staff');
    assert.equal(cur().params.disableClose, true);
    // An unattached close (the page was never built) keeps Build open; the launch button resumes it.
    closeChild();
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'build', 'closing the builder without attaching leaves Build open');
    click('.epr-launch');
    assert.equal(scene(), 'landing-page-builder', 'reopening resumes the builder');
    // The page attached (its record is built): the next normal close completes Build.
    window.gameState.globalVariables.se_landing_pages = { sso_login: { pageId: 'sso_login', built: true, choices: {} } };
    closeChild();
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'write');
    assert.equal(cur().container.querySelector('.epr-heading').textContent, 'Write');
});

test('the build stage offers Back to research, which reopens osint and leaves the stage on build', () => {
    const ep = e5Episode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint'] } });
    open(ep);
    assert.equal(epState().stage, 'build');
    click('.epr-back-research');
    assert.equal(scene(), 'osint-browser');
    assert.equal(cur().params?.start, '@home');
    closeChild();
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'build');
    assert.equal(failed().length, 0);
});

test('E5: the flip gets the built page; a mail send with nothing to replay is missed, not noSend', () => {
    const ep = e5Episode();
    setup(ep, {
        [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'build', 'write'],
            sent: { recordId: 'gone', targetId: 'sso_staff', templateId: null, blankIds: [] } },
        se_landing_pages: { sso_login: { pageId: 'sso_login', built: true, tellsFound: ['domain'],
            choices: { domainId: 'd_look', purpose: 'p_expired', fields: ['email', 'password'], padlock: true } } }
    });
    window.gameScenario.social.landingPages = [e5Page()];
    open(ep);
    assert.equal(epState().stage, 'flip');
    const { pageDef, choices, ...flat } = calls.flip[0].page;
    assert.deepEqual(flat, { url: 'https://quayho1t-sso.example/', padlock: true, heading: 'Sign in again',
        fields: ['Email address', 'Password'], button: 'Sign in', tells: ['domain'] });
    assert.equal(pageDef.id, 'sso_login', 'the flip gets the page definition for the builder renderer (P4-1)');
    assert.equal(choices.purpose, 'p_expired');
    assert.equal(calls.flip[0].missed, false, 'the page is there to show');

    // no page built and the sent record cannot be replayed: missed
    setup(e1Missed(), { [M.stateKey('e1_fixture')]: { v: 1, done: ['brief', 'osint', 'write'],
        sent: { recordId: 'gone', targetId: 'supplier_contact', templateId: null, blankIds: [] } } });
    open(e1Missed());
    assert.equal(calls.flip[0].message, null);
    assert.equal(calls.flip[0].page, null);
    assert.equal(calls.flip[0].missed, true);
});
const e1Missed = () => fullEpisode();

test('defendOnly has its own defend wording (no "receiving end"), and a full run keeps it', () => {
    const ep = { ...fullEpisode(), id: 'e1_fixture_defend', variant: 'defendOnly' };
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief'] } });
    open(ep);
    assert.equal(epState().stage, 'defend');
    assert.equal(panelText().includes('receiving end'), false);
    const full = fullEpisode();
    setup(full, { [M.stateKey(full.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip'] } });
    open(full);
    assert.ok(panelText().includes('receiving end'));
});

test('a defendOnly role swap reads Take the calls without the "seat you just called" line', () => {
    const ep = { ...e3Episode(), id: 'e3_fixture_defend', variant: 'defendOnly' };
    setupE3({ [M.stateKey('e3_fixture_defend')]: { v: 1, done: ['brief'] } });
    window.gameScenario.social.awarenessEpisode = ep;
    startEpisodeRunner(kiosk(ep.id), { deps: callDeps });
    assert.equal(epState().stage, 'defend');
    assert.equal(panelHeading(), 'Take the calls');
    assert.equal(panelText().includes('just called'), false);
});

test('defend intro: strings.defendIntro replaces the line; without it the default fits messages, pages or calls', () => {
    // set kinds, from the merged set: the most common of call / page / everything else
    const kinds = (...k) => ({ messages: k.map((kind, i) => ({ id: `m${i}`, kind })) });
    assert.equal(defendSetKind(kinds('email', 'playerSent', 'sms')), 'messages');
    assert.equal(defendSetKind(kinds('page', 'page', 'page', 'email')), 'pages');
    assert.equal(defendSetKind(kinds('call', 'call', 'push')), 'calls');
    assert.equal(defendSetKind(kinds('page', 'email')), 'messages', 'a tie is messages');
    assert.equal(defendSetKind(kinds('page', 'sms')), 'pages', 'a tie with no email takes the non-email kind');
    assert.equal(defendSetKind(kinds('sms', 'sms', 'page', 'page')), 'pages', 'tie order: pages before phone');
    assert.equal(defendSetKind(kinds('page', 'sms', 'email')), 'messages', 'a tie with an email stays messages');
    assert.equal(defendSetKind(null, { defend: { calls: [{ id: 'c' }] } }), 'calls');
    assert.equal(defendSetKind(kinds('call', 'email', 'email'), { defend: { calls: [{ id: 'c' }] } }), 'calls',
        'the role swap reads as calls even when the set has more emails');
    assert.equal(defendSetKind(null), 'messages');
    const pagesFull = defendCopy({ variant: 'full' }, kinds('page', 'page'));
    assert.ok(pagesFull.text.includes('page') && !pagesFull.text.includes('inbox'));
    assert.equal(pagesFull.button, 'Open the pages');
    assert.ok(!defendCopy({ variant: 'defendOnly' }, kinds('page')).text.includes('following the links'));

    // E1-like run: the inbox line, then the authored line in the real panel
    const full = fullEpisode();
    setup(full, { [M.stateKey(full.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip'] } });
    open(full);
    assert.equal(epState().stage, 'defend');
    assert.ok(panelText().includes('Go through the inbox'));
    const authored = { ...fullEpisode(), strings: { ...fullEpisode().strings, defendIntro: 'Now read the <b>queue</b> as Tom would.' } };
    setup(authored, { [M.stateKey(authored.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip'] } });
    open(authored);
    assert.equal(cur().container.querySelector('.epr-text').textContent, 'Now read the <b>queue</b> as Tom would.');
    assert.ok(cur().container.querySelector('.epr-text b') === null, 'text, not HTML');
    assert.equal(cur().container.querySelector('.epr-launch').textContent, 'Open the inbox', 'the button still fits the set');

    // E5-like defendOnly run on a page set: no inbox wording
    const pages = { ...fullEpisode(), id: 'e5_fixture_defend', variant: 'defendOnly' };
    setup(pages, { [M.stateKey(pages.id)]: { v: 1, done: ['brief'] } });
    window.gameScenario.social.triageSets = [{ ...defendSet(), messages: [
        { id: 'p1', kind: 'page', page: { url: 'https://a.example/' } }, { id: 'p2', kind: 'page', page: { url: 'https://b.example/' } }] }];
    open(pages);
    assert.equal(epState().stage, 'defend');
    assert.ok(panelText().includes('Look at each page'));
    assert.equal(panelText().includes('inbox'), false);
    assert.equal(cur().container.querySelector('.epr-launch').textContent, 'Open the pages');
});

test('defend button follows the set kind (phone, voice) even when strings.defendIntro is set', () => {
    const kinds = (...k) => ({ messages: k.map((kind, i) => ({ id: `m${i}`, kind })) });
    // E6-like: three texts, two QR notices, one email; E7-like: three voicemails, two emails
    assert.equal(defendSetKind(kinds('sms', 'sms', 'qr', 'qr', 'email', 'sms')), 'phone');
    assert.equal(defendSetKind(kinds('voicemail', 'voicemail', 'voicemail', 'email', 'email')), 'voice');
    assert.equal(defendSetKind(kinds('push', 'sms', 'email')), 'phone');
    assert.equal(defendSetKind(kinds('voicemail', 'email')), 'messages', 'a tie is messages');
    assert.equal(defendSetKind(kinds('sms', 'voicemail', 'email')), 'messages', 'no group ahead is messages');
    for (const variant of ['full', 'defendOnly']) {
        assert.equal(defendCopy({ variant }, kinds('sms', 'qr', 'email')).button, 'Open the phone');
        assert.equal(defendCopy({ variant }, kinds('voicemail', 'voicemail', 'email')).button, 'Open the voicemail');
        assert.ok(!defendCopy({ variant }, kinds('voicemail', 'voicemail')).text.includes('inbox'));
        assert.ok(!defendCopy({ variant }, kinds('sms', 'sms')).text.includes('inbox'));
    }

    const intro = 'Go through the voicemails and emails and decide what to do with each one.';
    const runs = [
        ['e7_fixture_defend', ['voicemail', 'voicemail', 'voicemail', 'email', 'email'], 'Open the voicemail'],
        ['e6_fixture_defend', ['sms', 'sms', 'qr', 'qr', 'email', 'sms'], 'Open the phone']
    ];
    for (const [id, ks, button] of runs) {
        const ep = { ...fullEpisode(), id, variant: 'defendOnly', strings: { ...fullEpisode().strings, defendIntro: intro } };
        setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief'] } });
        window.gameScenario.social.triageSets = [{ ...defendSet(), messages: ks.map((kind, i) => ({
            id: `x${i}`, kind, from: 'A', subject: 's', body: 'b', transcript: [{ who: 'A', text: 't' }] })) }];
        open(ep);
        assert.equal(epState().stage, 'defend');
        assert.equal(cur().container.querySelector('.epr-text').textContent, intro, 'the authored line is kept');
        assert.equal(cur().container.querySelector('.epr-launch').textContent, button, `${id}: the button fits the set`);
    }
});

test('flip split: a landed send with no tells to replay is landedNoTells, not missed', () => {
    const ep = fullEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, stage: 'flip', done: ['brief', 'osint', 'write'],
        sent: { recordId: 'sent_1', targetId: 'supplier_contact', templateId: 'tpl_bank', blankIds: [] } } });
    window.mailState.mailboxes.analyst.messages.push({
        id: 'sent_1', folder: 'sent', fromAccount: 'analyst', targetId: 'supplier_contact', gameTime: 100,
        subject: 'Updated bank details', templates: { opening: 'tpl_bank' }, slots: {}, landed: true, tells: []
    });
    open(ep);
    const f = calls.flip[0];
    assert.equal(f.missed, false);
    assert.equal(f.landedNoTells, true);
});

test('aw-ux2: a landed send with no tells replays the message when flipDefenderLineByChoice has the chosen pretext', () => {
    const run = (strings) => {
        const ep = { ...fullEpisode(), strings: { ...fullEpisode().strings, ...strings } };
        setup(ep, { [M.stateKey(ep.id)]: { v: 1, stage: 'flip', done: ['brief', 'osint', 'write'],
            sent: { recordId: 'sent_1', targetId: 'supplier_contact', templateId: 'tpl_bank', blankIds: [] } } });
        window.mailState.mailboxes.analyst.messages.push({
            id: 'sent_1', folder: 'sent', fromAccount: 'analyst', targetId: 'supplier_contact', gameTime: 100,
            from: { name: 'Analyst', address: 'analyst@harlowpackaging.example' }, to: 'tom.reilly@fixture.example',
            subject: 'Updated bank details', body: 'Please use the new account. {{link:x}}', templates: { opening: 'tpl_bank' },
            slots: {}, landed: true, tells: []
        });
        open(ep);
        return calls.flip.at(-1);
    };
    const f = run({ flipDefenderLineByChoice: { tpl_bank: 'You chose the bank pretext.' } });
    assert.equal(f.landedNoTells, false);
    assert.equal(f.missed, false);
    assert.equal(f.message.subject, 'Updated bank details');
    assert.equal(f.message.body, 'Please use the new account.', 'link tokens are dropped');
    assert.deepEqual(f.message.truth.flags, [], 'no tells to list');
    assert.equal(f.templateId, 'tpl_bank');
    // A line authored for another pretext, or none at all, leaves the old view.
    const other = run({ flipDefenderLineByChoice: { tpl_other: 'Other.' } });
    assert.equal(other.message, null);
    assert.equal(other.landedNoTells, true);
    const none = run({});
    assert.equal(none.message, null);
    assert.equal(none.landedNoTells, true);
});

test('aw-ux2: getTestState reports variant brief for a brief episode, defendOnly and full as before', () => {
    assert.equal(M.variantOf({ variant: 'brief' }), 'brief');
    assert.equal(M.variantOf({ variant: 'defendOnly' }), 'defendOnly');
    assert.equal(M.variantOf({ variant: 'full' }), 'full');
    assert.equal(M.variantOf({}), 'full');
    assert.deepEqual(M.stagesFor({ variant: 'brief' }), ['brief']);
    const ep = { ...fullEpisode(), variant: 'brief', stages: ['brief'] };
    setup(ep);
    open(ep);
    assert.equal(epState().variant, 'brief');
});

test('aw1/aw4/aw6: the debrief gets the report route, rule of thumb and team size; the host page wins', () => {
    const ep = { ...fullEpisode(), id: 'e1_fixture_defend', variant: 'defendOnly', debrief: { mondayCard: 'slot:customer_report_route' } };
    setup(ep);
    window.gameScenario.social.awareness = { reportRoute: 'Use the Report button.', ruleOfThumb: 'Stop. Check. Report.', teamSize: 9 };
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 100, reportRate: 1, reportCount: 1, phishVerified: 1, answers: [] };
    cur().complete(true);
    let d = calls.debrief.at(-1);
    assert.deepEqual(d.reportRoute, { heading: 'How to report here', text: 'Use the Report button.', configured: true });
    assert.deepEqual(d.ruleOfThumb, { heading: '', text: 'Stop. Check. Report.' });
    assert.equal(d.teamSize, 9);
    assert.equal(stored(ep.id).defend.teamProtected, 2, 'the tally is kept for a reopen');
    click('.stub-finish');
    // with nothing configured the slot gives the generic line; the host page's setting wins over the scenario's
    setup(ep);
    window.breakEscapeConfig = { awareness: { reportRoute: { heading: 'Reporting here', text: 'Forward to security.' } } };
    try {
        open(ep);
        click('.epr-start');
        click('.epr-launch');
        cur().gameResult = { setId: 'fixture_inbox', percent: 100, reportRate: 1, answers: [] };
        cur().complete(true);
        d = calls.debrief.at(-1);
        assert.deepEqual(d.reportRoute, { heading: 'Reporting here', text: 'Forward to security.', configured: true });
        assert.equal(d.ruleOfThumb, null);
        assert.equal(d.teamSize, null);
        click('.stub-finish');
        setup(ep);
        delete window.breakEscapeConfig;
        open(ep);
        click('.epr-start');
        click('.epr-launch');
        cur().gameResult = { setId: 'fixture_inbox', percent: 100, reportRate: 1, answers: [] };
        cur().complete(true);
        assert.equal(calls.debrief.at(-1).reportRoute.configured, false);
        click('.stub-finish');
    } finally {
        delete window.breakEscapeConfig;
    }
});

// ── reusability options: stage copy, step labels ───────────────────────────────
test('strings.stages overrides a stage panel line by line and leaves the others alone', () => {
    const ep = fullEpisode();
    setup(ep);
    open(ep);
    click('.epr-start');
    assert.equal(panelHeading(), 'Look around', 'default heading with no override');
    assert.equal(cur().container.querySelector('.epr-launch').textContent, 'Open the browser');

    const ep2 = { ...fullEpisode(), strings: { ...fullEpisode().strings,
        stages: { osint: { heading: 'Recon', button: 'Open the map' } } } };
    setup(ep2);
    open(ep2);
    click('.epr-start');
    assert.equal(panelHeading(), 'Recon');
    assert.equal(cur().container.querySelector('.epr-launch').textContent, 'Open the map');
    assert.ok(panelText().includes('Open the browser and find out what you can'), 'text keeps its default');
});

test('strings.stepLabels reaches the step strip; no override leaves the labels undefined', () => {
    const ep = fullEpisode();
    setup(ep);
    open(ep);
    assert.equal(cur()._stripLabels(), undefined);
    const ep2 = { ...fullEpisode(), strings: { ...fullEpisode().strings, stepLabels: { osint: 'Recon' } } };
    setup(ep2);
    open(ep2);
    assert.deepEqual(cur()._stripLabels(), { osint: 'Recon' });
});

test('the defend and mfa stage copy is overridable through strings.stages', () => {
    const ep = { ...fullEpisode(), strings: { stages: { defend: { heading: 'Your turn' } } } };
    setup(ep);
    open(ep);
    assert.equal(cur()._stageCopy('defend').heading, 'Your turn');
    assert.equal(cur()._stageCopy('defend').button, 'Open the inbox');
    assert.ok(cur()._stageCopy('mfa').text.startsWith('You have the password'));
});

test('a null conclusionTaskId reaches the triage options as null (standalone beat)', () => {
    const ep = { ...fullEpisode(), standalone: false };
    delete ep.conclusionTaskId;
    const o = M.childLaunch(ep, 'defend');
    assert.equal(o.kind, 'triage');
    assert.equal(o.options.conclusionTaskId, null);
});

// ── ENG-01: the flip aftermath and episode-level stepLabels ──────────────────
test('ENG-01: the flip is handed episode.flipAftermath only when the send landed', () => {
    const block = { heading: 'Now you are Kieran', items: [{ id: 'fa_sent', kind: 'email', to: 'x@fixture.example', subject: 's' }] };
    const flipState = () => ({ [M.stateKey('e1_fixture')]: { v: 1, stage: 'flip', done: ['brief', 'osint', 'write'],
        sent: { recordId: 'sent_1', targetId: 'supplier_contact', templateId: 'tpl_bank', blankIds: [] } } });
    const record = (landed) => window.mailState.mailboxes.analyst.messages.push({
        id: 'sent_1', folder: 'sent', fromAccount: 'analyst', targetId: 'supplier_contact', gameTime: 100,
        subject: 'Updated bank details', templates: { opening: 'tpl_bank' }, slots: {}, landed, tells: ['senderTrust']
    });
    const ep = { ...fullEpisode(), flipAftermath: block };
    setup(ep, flipState()); record(true); open(ep);
    assert.deepEqual(calls.flip[0].aftermath, block);
    setup(ep, flipState()); record(false); open(ep);
    assert.equal('aftermath' in calls.flip[0], false, 'a miss gets none');
    // key absent: the props are exactly as before
    const plain = fullEpisode();
    setup(plain, flipState()); record(true); open(plain);
    assert.equal('aftermath' in calls.flip[0], false);
    // nothing sent: no replay, so no aftermath
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write'], sent: null } }); open(ep);
    assert.equal('aftermath' in calls.flip[0], false);
});

test('ENG-01: episode.stepLabels overrides flip and keeps the call default otherwise', () => {
    const call = { ...fullEpisode(), attack: { callId: 'a_call' }, stepLabels: { osint: 'Recon' } };
    setup(call); open(call);
    assert.deepEqual(cur()._stripLabels(), { flip: 'The call', osint: 'Recon' });
    const click1 = { ...fullEpisode(), stepLabels: { flip: 'The click' } };
    setup(click1); open(click1);
    assert.deepEqual(cur()._stripLabels(), { flip: 'The click' });
    const both = { ...call, stepLabels: { flip: 'The vishing call' }, strings: { stepLabels: { flip: 'ignored', defend: 'Triage' } } };
    setup(both); open(both);
    assert.deepEqual(cur()._stripLabels(), { flip: 'The vishing call', defend: 'Triage' }, 'episode-level wins over strings');
});

// ── D227 A1: the triage result card folds into the debrief for a self-paced episode ───────────────

test('D227 A: a self-paced episode with a debrief asks the triage for the trims and the fold', () => {
    const ep = fullEpisode();
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip'] } });
    open(ep);
    click('.epr-launch');
    assert.equal(calls.triage.length, 1);
    assert.equal(calls.triage[0].episodeTrims, true);
    assert.equal(calls.triage[0].foldResult, true);
    assert.equal(calls.triage[0].debriefFollows, true);
});

test('D227 A: a facilitated episode keeps its result card (trims on, no fold)', () => {
    const ep = { ...fullEpisode(), facilitated: true };
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write', 'flip'] } });
    open(ep);
    click('.epr-launch');
    assert.equal(calls.triage[0].foldResult, false);
    assert.equal(calls.triage[0].debriefFollows, true);
});

test('D227 A: foldsResult is false for a facilitated run, a stage with no debrief after it, and a stage not in the episode', () => {
    const ep = fullEpisode();
    assert.equal(foldsResult(ep, 'defend'), true);
    assert.equal(foldsResult({ ...ep, facilitated: true }, 'defend'), false);
    assert.equal(foldsResult({ ...ep, stages: ['brief', 'defend'] }, 'defend'), false, 'a check ends on its result');
    assert.equal(foldsResult(ep, 'nowhere'), false);
    assert.equal(foldsResult({ ...ep, foldResult: false }, 'defend'), false, 'foldResult false keeps the sort result card');
    assert.equal(foldsResult({ ...ep, foldResult: true }, 'defend'), true);
});

test('D227 A1: foldedHeadline prefers the live headline, then the set band for the percent, never throws', () => {
    const set = { bands: [{ min: 0, headline: 'Low band' }, { min: 50, headline: 'High band' }] };
    assert.equal(foldedHeadline({ percent: 90, headline: 'Live one' }, set), 'Live one');
    assert.equal(foldedHeadline({ percent: 90 }, set), 'High band');
    assert.equal(foldedHeadline({ percent: 10 }, set), 'Low band');
    assert.equal(foldedHeadline(null, set), null);
    assert.equal(foldedHeadline({}, set), null);
    // CA20 R3 M1: with no live headline, the band key saved with the round wins when its percent matches
    const capped = { bands: [{ min: 0, headline: 'Low band' }, { min: 50, headline: 'Mid band' }, { min: 85, headline: 'Top band' }] };
    assert.equal(foldedHeadline({ percent: 90 }, capped, { p_percent: 90, p_band: '90:50' }, 'p_'), 'Mid band');
    assert.equal(foldedHeadline({ percent: 90 }, capped, { p_percent: 90, p_band: '93:50' }, 'p_'), 'Top band', 'another percent: ignored');
    assert.equal(foldedHeadline({ percent: 90 }, capped, {}, 'p_'), 'Top band', 'an older save: the band for the percent');
    assert.equal(foldedHeadline({ percent: 90, headline: 'Live one' }, capped, { p_band: '90:50' }, 'p_'), 'Live one');
});

test('D227 A1: the weakest-skill fallback is the set resultCopy line, else the generic next step for its kinds', () => {
    const inbox = { messages: [{ id: 'a', kind: 'email' }] };
    assert.match(foldedWeakestNudge(inbox), /^Look for it in the next messages you get at work, and if you are not sure/);
    assert.match(foldedWeakestNudge(inbox, true), /^Look for them in the next messages/);
    assert.match(foldedWeakestNudge({ messages: [{ id: 'p', kind: 'page' }] }), /^Read the address bar/);
    assert.equal(foldedWeakestNudge({ resultCopy: { weakest: 'Practise {it} daily.' }, messages: [] }, true), 'Practise them daily.');
});

// ── ca13: the assistant window's outcome globals and approval recap ───────────────
const outcomeEpisode = () => ({ ...fullEpisode(),
    assistant: { title: 'Brightwell Assist', summarise: { button: 'Go', reply: 'Hi' },
        outcomeGlobals: { draft: 'e13_draft_outcome', approval: 'e13_approval' } } });
const atFlip = (ep) => setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief', 'osint', 'write'] } });
const gv = () => window.gameState.globalVariables;

test('assistant outcomes: the flip writes only the configured names, strings only, before the stage completes', () => {
    const ep = outcomeEpisode();
    atFlip(ep);
    open(ep);
    click('.stub-continue');
    cur().gameResult = { setGlobals: { e13_draft_outcome: 'missed', e13_approval: 'injection_approved',
        stray_global: 'x', e13_other: 'y' } };
    closeChild();
    assert.equal(gv().e13_draft_outcome, 'missed');
    assert.equal(gv().e13_approval, 'injection_approved');
    assert.equal(gv().stray_global, undefined, 'a name the episode did not configure is ignored');
    assert.equal(gv().e13_other, undefined);
    assert.ok(stored(ep.id).done.includes('flip'));
});

test('assistant outcomes: a non-string value is ignored, and no setGlobals writes nothing', () => {
    const ep = outcomeEpisode();
    atFlip(ep);
    open(ep);
    click('.stub-continue');
    cur().gameResult = { setGlobals: { e13_draft_outcome: 5, e13_approval: { a: 1 } } };
    closeChild();
    assert.equal(gv().e13_draft_outcome, undefined);
    assert.equal(gv().e13_approval, undefined);
    assert.ok(stored(ep.id).done.includes('flip'));
    // an episode with no outcomeGlobals ignores setGlobals altogether
    const plain = { ...fullEpisode(), assistant: { title: 'A', summarise: { button: 'Go', reply: 'Hi' } } };
    atFlip(plain);
    open(plain);
    click('.stub-continue');
    cur().gameResult = { setGlobals: { e13_draft_outcome: 'missed' } };
    closeChild();
    assert.equal(gv().e13_draft_outcome, undefined);
});

test('assistant outcomes: finished:false writes nothing and leaves the flip open', () => {
    const ep = outcomeEpisode();
    atFlip(ep);
    open(ep);
    click('.stub-continue');
    cur().gameResult = { finished: false, setGlobals: { e13_approval: 'injection_refused' } };
    closeChild();
    assert.equal(gv().e13_approval, undefined);
    assert.ok(!stored(ep.id).done.includes('flip'), 'the flip is not complete');
    assert.equal(epState().stage, 'flip');
});

test('assistant recap: the approval row reaches the debrief with the chosen and safer move', () => {
    const ep = outcomeEpisode();
    atFlip(ep);
    open(ep);
    click('.stub-continue');
    const row = { situation: 'The assistant asked to send the contact list', chosen: 'Approve', right: "Don't approve", reason: 'It came from the email.' };
    cur().gameResult = { recap: [row] };
    closeChild();
    click('.epr-launch');
    cur().gameResult = { setId: 'fixture_inbox', percent: 100, reportRate: 1, answers: [] };
    cur().complete(true);
    assert.deepEqual(calls.debrief.at(-1).assistantRecap, [row]);
});

// ca16 round 2: the debrief gets the truth truthWhen resolved from the live globals and the sort answers.
test('ca16 r2: the runner hands the debrief a set whose truth follows truthWhen (globals and sort answers)', () => {
    const ep = { ...fullEpisode(), id: 'e1_fixture_defend', variant: 'defendOnly' };
    setup(ep, { beat_done: true });
    const set = window.gameScenario.social.triageSets[0];
    set.messages = [
        { id: 'tw_a', from: 'A', subject: 'x', body: 'y', truth: { isPhish: true, flags: [], ifTrusted: 'Base.' },
          truthWhen: [
              { condition: 'globalVars.beat_done === true', truth: { ifTrusted: 'From a global.' } },
              { condition: "globalVars.sort_tw_b === 'delete'", truth: { reportReply: 'From a sort answer.' } }
          ] },
        { id: 'tw_b', from: 'B', subject: 'x', body: 'y', truth: { isPhish: true, flags: [], ifTrusted: 'B base.' } }
    ];
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    cur().gameResult = { setId: set.id, percent: 100, reportRate: 1, answers: [{ id: 'tw_b', verdict: 'delete' }] };
    cur().complete(true);
    const shown = calls.debrief.at(-1).set.messages;
    assert.equal(shown[0].truth.ifTrusted, 'From a global.');
    assert.equal(shown[0].truth.reportReply, 'From a sort answer.');
    assert.equal(shown[1].truth.ifTrusted, 'B base.', 'a message without truthWhen keeps its own truth');
    assert.equal(set.messages[0].truth.ifTrusted, 'Base.', 'the stored set is not mutated');
    click('.stub-finish');
});

// ── CA engine 2b: Back to research from an empty Compose ─────────────────────
test('2b: mail asks to go back to research: the reopened runner opens research on the first site', async () => {
    const ep = fullEpisode();
    setup(ep);
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    closeChild();
    assert.equal(epState().stage, 'write');
    stub.mailSend = false;
    click('.epr-launch');
    assert.equal(scene(), 'mail-client');
    assert.equal(typeof cur().params.onBackToResearch, 'function', 'the runner hands mail the callback');
    cur().params.onBackToResearch();
    closeChild(); // mail leaves as a normal exit with nothing sent
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(scene(), 'osint-browser');
    assert.equal(cur().params.start, '@home');
    closeChild();
    assert.equal(scene(), 'episode-runner');
    assert.equal(epState().stage, 'write', 'research closes back to the write stage');
});

// Back to research keeps the compose picks in memory only: kept across the trip, gone on a real close or a send.
const PICKS = { contactId: 'supplier_contact', to: 'a@b.example', templates: { pretext: 'p1' }, slots: {} };
async function backToResearchWith(picks) {
    const ep = fullEpisode();
    setup(ep);
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    closeChild();
    stub.mailSend = false;
    click('.epr-launch');
    cur().params.onBackToResearch(picks);
    closeChild();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(scene(), 'osint-browser');
    closeChild();
    assert.equal(scene(), 'episode-runner');
    return ep;
}

test('2b: Back to research keeps the compose picks for the next compose open', async () => {
    await backToResearchWith(PICKS);
    click('.epr-launch');
    assert.equal(scene(), 'mail-client');
    assert.deepEqual(cur().params.initialDraft, PICKS);
    assert.deepEqual(stored('e1_fixture') && Object.keys(stored('e1_fixture')).filter((k) => /draft/i.test(k)), [], 'nothing about the draft is stored');
    closeChild();
});

test('2b: closing the runner for real (not Back) drops the kept picks', async () => {
    await backToResearchWith(PICKS);
    closeChild(); // the runner itself, not a child launch
    open(fullEpisode());
    click('.epr-launch');
    assert.equal(scene(), 'mail-client');
    assert.equal(cur().params.initialDraft, undefined);
    closeChild();
});

test('2b: a send drops the kept picks', async () => {
    await backToResearchWith(PICKS);
    click('.epr-launch');
    cur().params.onSend({}, null, null, { record: { id: 'sent_1' } });
    closeChild();
    await new Promise((r) => setTimeout(r, 20));
    if (scene() === 'episode-runner') {
        const l = cur().container.querySelector('.epr-launch');
        if (l && epState().stage === 'write') { l.click(); assert.equal(cur().params.initialDraft, undefined); }
    }
    // Back with no picks also clears any earlier pick.
    await backToResearchWith(null);
    click('.epr-launch');
    assert.equal(cur().params.initialDraft, undefined);
    closeChild();
});

test('2b m6: an episode with no research stage hands mail no Back to research callback', () => {
    const ep = { ...fullEpisode(), stages: ['brief', 'write', 'flip', 'defend', 'debrief'] };
    setup(ep, { [M.stateKey(ep.id)]: { v: 1, done: ['brief'] } });
    open(ep);
    assert.equal(epState().stage, 'write');
    stub.mailSend = false;
    click('.epr-launch');
    assert.equal(scene(), 'mail-client');
    assert.equal(cur().params.onBackToResearch, undefined, 'no research stage: no callback, so no button');
    closeChild();
});

test('2b: a plain close of mail does not open research', async () => {
    const ep = fullEpisode();
    setup(ep);
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    closeChild();
    stub.mailSend = false;
    click('.epr-launch');
    closeChild();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(scene(), 'episode-runner');
});

// ── CA engine 4: the sort drill and privacy panel write fixed-name globals ───
class StubDrill extends StubOverlay {}
FW.registerScene('sort-drill', StubDrill);
FW.registerScene('privacy-panel', StubDrill);
const drillEpisode = () => ({
    id: 'e4_fixture', role: 'staff', variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'],
    brand: { name: 'Fixture', logoText: 'FIX', accent: '#2f6f5e' },
    defend: { setId: 'fixture_inbox', stage: null }, strings: {},
    sortDrill: { bins: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], cards: [{ id: 'c1', situation: 's', bin: 'a', reason: 'r' }] },
    privacyPanel: { settings: [{ id: 's1', label: 'S', closesFacts: ['f1'] }] }
});
const g4 = () => window.gameState.globalVariables;

test('4: a finished scored drill writes drill_done and drill_wrong; a part-way close writes nothing', () => {
    const ep = drillEpisode();
    setup(ep);
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    assert.equal(scene(), 'sort-drill');
    cur().gameResult = { aborted: true };
    cur().complete(false);
    assert.equal(g4().episode_e4_fixture_defend_drill_done, undefined);
    assert.equal(g4().episode_e4_fixture_defend_drill_wrong, undefined);
    assert.equal(scene() === 'sort-drill', false);
    // reopen the drill and finish it
    while (FW.currentMinigame) FW.forceCloseMinigame();
    open(ep);
    click('.epr-launch');
    assert.equal(scene(), 'sort-drill');
    cur().gameResult = { scored: true, total: 6, placed: 5, correct: 3, percent: 60 };
    cur().complete(true);
    assert.equal(g4().episode_e4_fixture_defend_drill_done, true);
    assert.equal(g4().episode_e4_fixture_defend_drill_wrong, 2);
});

test('4: an unscored drill writes drill_done only', () => {
    const ep = drillEpisode();
    setup(ep);
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    cur().gameResult = { total: 4, placed: 4 };
    cur().complete(true);
    assert.equal(g4().episode_e4_fixture_defend_drill_done, true);
    assert.equal('episode_e4_fixture_defend_drill_wrong' in g4(), false);
});

test('4: a finished privacy panel writes privacy_done and privacy_tightened; X writes nothing', () => {
    const ep = drillEpisode();
    delete ep.sortDrill;
    setup(ep);
    open(ep);
    click('.epr-start');
    click('.epr-launch');
    assert.equal(scene(), 'privacy-panel');
    cur().gameResult = { aborted: true };
    cur().complete(false);
    assert.equal('episode_e4_fixture_defend_privacy_done' in g4(), false);
    while (FW.currentMinigame) FW.forceCloseMinigame();
    open(ep);
    click('.epr-launch');
    cur().gameResult = { settings: 3, tightened: 2, facts: 4, closed: 3 };
    cur().complete(true);
    assert.equal(g4().episode_e4_fixture_defend_privacy_done, true);
    assert.equal(g4().episode_e4_fixture_defend_privacy_tightened, 2);
});
