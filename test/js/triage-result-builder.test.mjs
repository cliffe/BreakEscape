// ca12 walk-in E1a: the shared completion-result builder (inbox-triage/triage-result.js).
// The live round's _buildResult now calls it, so the two are the same by construction; these tests
// pin the field list and the per-answer flags, and check the live result against a hand-built one.
// Run with: node --test test/js/triage-result-builder.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'triage-result-builder-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js',
    'utils/global-condition.js', 'utils/parse-literal.js','minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/flip-view.js'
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
const { buildTriageResult } = await mod('minigames/inbox-triage/triage-result.js');

const realMail = { id: 'real_mail', from: { name: 'Marsh End Eggs', address: 'orders@marshend.example' }, to: 'you@brightwell.example',
    subject: 'Order 4471 confirmed', time: '09:00', body: 'Thanks for the order.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: false, flags: [], whyFine: { default: 'The supplier you order from.' } } };
const phishMail = { id: 'phish_mail', from: { name: 'Tarrowby IT Service Desk', address: 'it-servicedesk@tarrowbey.example' }, to: 'you@brightwell.example',
    subject: 'Scan to keep your sign-in', time: '09:10', body: 'Scan the code before midnight.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: true, flags: ['lookalike_domain', 'urgencyCalibrated'] } };
const set = {
    id: 'rb1', title: 'RB1', stage: 'training', scoringProfile: 'awareness', verifyVerdict: true, feedbackMode: 'immediate',
    headerPanel: 'off', glossary: 'closed', confirmPrompt: false,
    outcome: { setGlobalPrefix: 'rb1_', passPercent: 40 }, messages: [phishMail, realMail]
};

function liveRound(params = {}) {
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new InboxTriageMinigame(container, { set, social: { triageSets: [set] }, episodeTrims: true, ...params });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    const q = (s) => scene.container.querySelector(s);
    const click = (n) => n.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    click(q('.tri-start'));
    click(q('.mail-row[data-id="phish_mail"]'));
    click(q('.tri-verdict[data-verdict="trust"]'));   // a Trust: sheetless
    click(q('.mail-row[data-id="real_mail"]'));
    click(q('.tri-verdict[data-verdict="verify"]'));
    const confirm = q('.tri-confirm');
    if (confirm) click(confirm);                      // unflagged
    return scene;
}

test('E1a: the live result is the shared builder\'s result, field for field, with pass and passPercent', () => {
    const s = liveRound();
    const live = s._buildResult();
    const built = buildTriageResult(s._score(), s.answers, { setId: set.id, stage: s.stage, profile: s.profile, passPercent: s.passPercent, total: s.messages.length, skipped: s.skipped });
    assert.deepEqual(live, built);
    assert.equal(live.passPercent, 40);
    assert.equal(typeof live.pass, 'boolean');
    assert.equal(live.setId, 'rb1');
    assert.equal(live.total, 2);
    assert.deepEqual(live.skipped, []);
    const phish = live.answers.find((a) => a.id === 'phish_mail');
    assert.equal(phish.sheetless, true);
    assert.equal(phish.verdict, 'trust');
    assert.equal(phish.isPhish, true);
    const real = live.answers.find((a) => a.id === 'real_mail');
    assert.equal(real.verdict, 'verify');
    assert.ok(!('unflagged' in real), 'unflagged is an input flag, not a result field');
});

test('E1a: the answers argument may be a Map, a list or an { id: answer } object', () => {
    const score = { percent: 50, headline: 'h', bandKey: '40', pass: true,
        perMessage: [{ id: 'a', verdict: 'verify', score: 90, isPhish: false }, { id: 'b', verdict: 'trust', score: 0, isPhish: true }] };
    const list = [{ id: 'a', verdict: 'verify', flags: ['x'], ms: 5 }, { id: 'b', verdict: 'trust', flags: [], ms: 0, sheetless: true }];
    const viaList = buildTriageResult(score, list, { setId: 's', passPercent: 0 });
    const viaMap = buildTriageResult(score, new Map(list.map((a) => [a.id, a])), { setId: 's', passPercent: 0 });
    const viaObj = buildTriageResult(score, Object.fromEntries(list.map((a) => [a.id, a])), { setId: 's', passPercent: 0 });
    assert.deepEqual(viaMap, viaList);
    assert.deepEqual(viaObj, viaList);
    assert.deepEqual(viaList.answers[0].flags, ['x']);
    assert.equal(viaList.answers[0].ms, 5);
    assert.equal(viaList.total, 2, 'total falls back to the scored count');
    assert.equal(viaList.pass, true);
});

test('E1a: the optional per-answer fields ride along only when they are set', () => {
    const score = { percent: 80, perMessage: [
        { id: 'a', verdict: 'report', score: 100, isPhish: true, tellsCredited: true },
        { id: 'b', verdict: 'delete', score: 50, isPhish: true, notCaught: true },
        { id: 'c', verdict: 'verify', score: 100, isPhish: false }] };
    const answers = [
        { id: 'a', verdict: 'report', flags: [], ms: 1, action: 'escalate', none: true },
        { id: 'b', verdict: 'delete', flags: ['f'], ms: 2, rang: ['one', 'two'] },
        { id: 'c', verdict: 'verify', flags: [], ms: 3 }];
    const r = buildTriageResult(score, answers, { setId: 's' });
    assert.deepEqual(r.answers[0], { id: 'a', verdict: 'report', flags: [], score: 100, ms: 1, isPhish: true, action: 'escalate', none: true, tellsCredited: true });
    assert.deepEqual(r.answers[1], { id: 'b', verdict: 'delete', flags: ['f'], score: 50, ms: 2, isPhish: true, notCaught: true, rang: ['one', 'two'] });
    assert.deepEqual(r.answers[2], { id: 'c', verdict: 'verify', flags: [], score: 100, ms: 3, isPhish: false });
});

test('E1a: an answer missing from the answers argument reads as empty, never throws', () => {
    const r = buildTriageResult({ perMessage: [{ id: 'z', verdict: 'trust', score: 0, isPhish: false }] }, [], { setId: 's' });
    assert.deepEqual(r.answers, [{ id: 'z', verdict: 'trust', flags: [], score: 0, ms: 0, isPhish: false }]);
    assert.deepEqual(buildTriageResult(null, null).answers, []);
});
