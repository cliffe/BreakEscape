// Marks engine display under scoring.choiceBands (the switch), the parts the card and debrief tests
// leave out: the own sign-in prompt's lines, band tones in the row badge and the result list, the
// right call on a Safe threat, the genuine Report line, and the verdict hint layer after a Safe answer.
// Without the switch each reads as before. Real inbox-triage modules in a jsdom document.
// Run with: node test/js/triage-bands-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'triage-bands-lines-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/helpers/step-stepper.js',
    'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/scroll-cue.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js'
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
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
window.gameState = { globalVariables: {} };

const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
const { kindVerdictLine, CHOICE_BAND_LINES } = await mod('minigames/inbox-triage/triage-kinds.js');
const { genuineFeedback, genuineFeedbackText } = await mod('minigames/inbox-triage/triage-scoring.js');

const BANDS = { scoring: { choiceBands: true, falseClaimsCost: true } };
const threat = (id, extra = {}) => ({
    id, from: { name: 'IT', address: 'it@quayh0lt.example' }, to: 'you@quayholt.example', time: '08:20',
    subject: `Reset now ${id}`, body: 'Click here.', truth: { isPhish: true, flags: [], ifTrusted: 'They get your password.', ...extra }
});
const real = (id, extra = {}) => ({
    id, from: { name: 'Sam', address: 'sam@quayholt.example' }, to: 'you@quayholt.example', time: '09:05',
    subject: `Rota ${id}`, body: 'Hi.', truth: { isPhish: false, flags: [], whyFine: { default: 'Fine.' }, ...extra }
});
const ownPush = () => ({
    id: 'push_own', kind: 'push', time: '09:30',
    push: { app: 'Authenticator', request: 'Approve?', account: 'a@b.example' },
    truth: { isPhish: false, flags: [], whyFine: { default: 'You started this sign-in.' } }
});

let current = null;
function open(messages, setExtra = {}, params = {}) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const set = {
        id: 'bl', title: 'Band lines', stage: 'mission', scoringProfile: 'awareness', verifyVerdict: true,
        feedbackMode: 'immediate', headerPanel: 'collapsed', glossary: 'closed', confirmPrompt: false,
        outcome: { setGlobalPrefix: 'bl_', passPercent: 0 }, ...setExtra, messages
    };
    // The schedule never fires, so only a wrong lock can open the hint layer.
    const scene = new InboxTriageMinigame(container, { set, social: { triageSets: [set] }, hintSchedule: () => () => {}, ...params });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    click($(scene, '.tri-start'));
    return scene;
}
const $ = (s, q) => s.container.querySelector(q);
const $$ = (s, q) => [...s.container.querySelectorAll(q)];
const click = (node) => node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const pick = (s, id) => click($(s, `.mail-row[data-id="${id}"]`));
function act(s, id, action) {
    pick(s, id);
    click($(s, `.tri-verdict[data-action="${action}"]`));
    const confirm = $(s, '.tri-confirm');
    if (confirm) click(confirm);
}
const cardOf = (s, id) => $$(s, '.tri-review-card').find((c) => c.dataset.messageId === id);
const lineOf = (s, id) => cardOf(s, id).querySelector('.tri-card-verdict').textContent;
const toneOf = (s, id) => ['right', 'acceptable', 'wrong'].find((t) => cardOf(s, id).querySelector('.tri-card-verdict').classList.contains(t));
const badge = (s, id) => $(s, `.mail-row[data-id="${id}"] .mail-row-badge`).classList;

// ── the learner's own sign-in prompt, denied ─────────────────────────────────────────────────

const PUSH_COST = 'Denying a sign-in you started costs only signing in again.';
const feedback = (messages, scoring) => genuineFeedback({
    messages, scoring, answers: messages.map((m) => ({ id: m.id, verdict: 'delete', flags: [] }))
});

// An own prompt the item scores 0 for denying (authored), so it stays with the refused real ones.
const ownPushWrong = () => ({ ...ownPush(), truth: { ...ownPush().truth, verdictPoints: { delete: 0 } } });

test('own prompt denied and scored 0: under the switch the cost line is only signing in again', () => {
    const fb = feedback([ownPushWrong()], BANDS.scoring);
    assert.equal(fb.flagged[0].ownPrompt, true);
    assert.equal(genuineFeedbackText(fb).cost, PUSH_COST);
    assert.equal(genuineFeedbackText(fb, { detail: true }).cost, PUSH_COST);
});

test('own prompt denied: without the switch the old cost of a refused real one', () => {
    const fb = feedback([ownPush()], null);
    assert.equal('ownPrompt' in fb.flagged[0], false);
    assert.match(genuineFeedbackText(fb).cost, /^Deleting or refusing a real one has a cost: /);
});

test('own prompt line gives way to a set\'s costBin, and to a second real one that was deleted', () => {
    assert.equal(genuineFeedbackText(feedback([ownPushWrong()], BANDS.scoring), { strings: { costBin: 'Set wording.' } }).cost, 'Set wording.');
    assert.match(genuineFeedbackText(feedback([ownPushWrong(), real('r1')], BANDS.scoring)).cost, /^Deleting or refusing a real one/);
});

test('own prompt denied: the built line is Safe with bands, as before without', () => {
    assert.equal(kindVerdictLine('push', false, 'delete', false, true),
        'Safe. That one was yours, so denying it only means signing in again.');
    const old = 'That one was yours. Denying it only means signing in again.';
    assert.equal(kindVerdictLine('push', false, 'delete', false, false), old);
    assert.equal(kindVerdictLine('push', false, 'delete'), old);
});

test('own prompt denied on the inbox card: "Safe." under the switch only', () => {
    let s = open([ownPush()], BANDS);
    act(s, 'push_own', 'deny');
    assert.match(lineOf(s, 'push_own'), /Safe\. That one was yours, so denying it only means signing in again\./);
    assert.equal(toneOf(s, 'push_own'), 'acceptable');
    s = open([ownPush()]);
    act(s, 'push_own', 'deny');
    assert.match(lineOf(s, 'push_own'), /That one was yours\. Denying it only means signing in again\./);
    assert.doesNotMatch(lineOf(s, 'push_own'), /Safe\./);
});

// ── band tones in the row badge and the result list ──────────────────────────────────────────

// Report a threat (Right, 60), delete one (Safe, 40), trust one (Wrong, 0).
const three = () => [threat('t_right'), threat('t_safe'), threat('t_wrong')];
function answerThree(s) {
    act(s, 't_right', 'report');
    act(s, 't_safe', 'delete');
    act(s, 't_wrong', 'trust');
}

test('row badge: under the switch a Safe threat is plain, with no tick and no cross', () => {
    const s = open(three(), BANDS);
    answerThree(s);
    assert.ok(badge(s, 't_right').contains('mail-row-badge-right'));
    assert.ok(badge(s, 't_safe').contains('mail-row-badge-plain'));
    assert.ok(badge(s, 't_wrong').contains('mail-row-badge-wrong'));
});

test('row badge: without the switch the same Delete is still wrong', () => {
    const s = open(three());
    answerThree(s);
    assert.ok(badge(s, 't_safe').contains('mail-row-badge-wrong'));
});

function resultRows(setExtra) {
    const s = open(three(), { feedbackMode: 'end', ...setExtra });
    answerThree(s);
    if (!$(s, '.tri-item-list')) click($(s, '.tri-next'));
    assert.ok($(s, '.tri-item-list'), 'the result list is shown');
    return (id) => {
        const li = $(s, `.tri-item[data-message-id="${id}"]`);
        const icon = li.firstElementChild;
        return { li, blank: icon.classList.contains('tri-icon-blank'), question: /mark-question/.test(icon.outerHTML),
            text: li.querySelector('.tri-item-verdict').textContent };
    };
}

test('result list: under the switch a Safe threat has no tick and is not marked for another look', () => {
    const row = resultRows(BANDS);
    assert.ok(row('t_safe').li.classList.contains('right'));
    assert.equal(row('t_safe').blank, true);
    assert.doesNotMatch(row('t_safe').text, /worth another look/);
    assert.equal(row('t_right').blank, false);
    assert.ok(row('t_wrong').li.classList.contains('review'));
    assert.equal(row('t_wrong').question, true);
});

test('result list: without the switch the same Delete is worth another look', () => {
    const row = resultRows({});
    assert.ok(row('t_safe').li.classList.contains('review'));
    assert.equal(row('t_safe').question, true);
    assert.match(row('t_safe').text, /worth another look/);
});

test('result list: a Safe threat is not called the right call', () => {
    assert.doesNotMatch(resultRows(BANDS)('t_safe').text, /right call/);
});

// ── the right call named on a Safe threat ────────────────────────────────────────────────────

test('Safe threat card: keeps "The right call was ..." under the switch, as it did without', () => {
    for (const setExtra of [BANDS, {}]) {
        const s = open([threat('t1'), threat('t2')], setExtra);
        act(s, 't1', 'delete');
        assert.match(lineOf(s, 't1'), /Safe, but not reported\..* The right call was Report or Verify\.$/);
        assert.equal(toneOf(s, 't1'), setExtra === BANDS ? 'acceptable' : 'wrong');
        act(s, 't2', 'report');
        assert.doesNotMatch(lineOf(s, 't2'), /right call was/);
    }
});

test('Safe threat card: an item line that names the right call is not followed by a second one', () => {
    const s = open([threat('t1', { deleteLine: 'Safe. The right call here is to report it.' })], BANDS);
    act(s, 't1', 'delete');
    assert.match(lineOf(s, 't1'), /You chose Delete\. Safe\. The right call here is to report it\.$/);
});

// ── a real item reported ─────────────────────────────────────────────────────────────────────

test('genuine Report card: Safe line under the switch at 40', () => {
    const s = open([real('r1')], BANDS);
    act(s, 'r1', 'report');
    assert.equal(toneOf(s, 'r1'), 'acceptable');
    assert.ok(lineOf(s, 'r1').endsWith(CHOICE_BAND_LINES.genuineReportSafe), lineOf(s, 'r1'));
    assert.match(lineOf(s, 'r1'), /Reported, which is safe, though it costs a colleague a little time to check\./);
});

test('genuine Report card: Right line under the switch where the item scores it 60', () => {
    const s = open([real('r1', { verdictPoints: { report: 60 } })], BANDS);
    act(s, 'r1', 'report');
    assert.equal(toneOf(s, 'r1'), 'right');
    assert.match(lineOf(s, 'r1'), /Right call: reported\. This one was real, and it still needed reporting\./);
});

test('genuine Report card: without the switch the old line, whatever the points', () => {
    for (const extra of [{}, { verdictPoints: { report: 60 } }]) {
        const s = open([real('r1', extra)]);
        act(s, 'r1', 'report');
        assert.match(lineOf(s, 'r1'), /Reported, which is safe, though a genuine \w+ costs a colleague a little time to check\./);
        assert.doesNotMatch(lineOf(s, 'r1'), /Right call/);
    }
});

// ── the verdict hint layer ───────────────────────────────────────────────────────────────────
// Decided: a Safe answer does not open the hint, because the card already names the right call.

function afterDeletingAThreat(setExtra, action = 'delete') {
    const s = open([threat('t1'), threat('t2')], setExtra, { skin: 'awareness' });
    act(s, 't1', action);
    const card = lineOf(s, 't1');
    pick(s, 't2');
    const hints = $$(s, '.tri-actions .tri-verdict-hint');
    assert.equal(s.getTestState().triage.verdictHints.mode, 'layer');
    assert.ok(hints.length > 0);
    return { card, shown: hints.filter((h) => h.hidden !== true).length, all: hints.length };
}

test('hint layer: under the switch a Safe Delete leaves the hint closed and the card names the right call', () => {
    const r = afterDeletingAThreat(BANDS);
    assert.equal(r.shown, 0);
    assert.match(r.card, /The right call was Report or Verify\./);
});

test('hint layer: under the switch a Wrong answer still opens it', () => {
    const r = afterDeletingAThreat(BANDS, 'trust');
    assert.equal(r.shown, r.all);
});

test('hint layer: without the switch the same Delete opens it, as before', () => {
    const r = afterDeletingAThreat({});
    assert.equal(r.shown, r.all);
    assert.match(r.card, /The right call was Report or Verify\./);
});

// The summary's cost line names what was reported: one kind by its own word, several as "item".
const costFor = (messages, scoring) => genuineFeedbackText(genuineFeedback({
    messages, scoring, answers: messages.map((m) => ({ id: m.id, verdict: 'report', flags: [] }))
})).cost;
const realOf = (kind) => ({ id: `r_${kind}`, kind, truth: { isPhish: false, flags: [], whyFine: { default: 'Fine.' } } });

test('cost line: under the switch a reported call, prompt or text is named as one', () => {
    for (const [kind, noun] of [['email', 'message'], ['call', 'call'], ['push', 'sign-in prompt'], ['sms', 'text'], ['voicemail', 'voicemail'], ['page', 'page']]) {
        assert.ok(costFor([realOf(kind)], BANDS.scoring).includes(`a report on a real ${noun} has a cost`), kind);
    }
    assert.ok(costFor([realOf('call'), realOf('email')], BANDS.scoring).includes('a report on a real item has a cost'));
});

test('cost line: without the switch it still says "message"', () => {
    assert.ok(costFor([realOf('call')], {}).includes('a report on a real message has a cost'));
    assert.ok(costFor([realOf('call'), realOf('page')], {}).includes('a report on a real message has a cost'));
});
