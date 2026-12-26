// ca11 room-beat review R1 m2/m5: a phish answered Verify shows the flat "That is a sound habit"
// by default, which reads as full praise above a half-credit score. The item's own
// truth.verifyLine (score-aware) must win in the debrief card, as it already does on the in-game
// review card. renderDebrief builds DOM, so this runs in jsdom.
// Run with: node --test test/js/ca11-debrief-verify-line.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca11-debrief-verify-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/flip-view.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/episode-model.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js',
    'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-scoring.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js', 'utils/display-dashes.js', 'ui/influence-bar.js',
    'systems/social-influence.js', 'systems/phish-rules.js', 'systems/global-writer.js', 'minigames/episode-runner/role-swap.js',
    'systems/awareness-measure.js', 'utils/escape-html.js', 'utils/author-html.js'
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
window.gameState = { globalVariables: {} };
const { renderDebrief } = await import(pathToFileURL(join(dir, 'minigames/episode-runner/debrief-view.js')).href);

// A phish answered Verify, scored below full marks (so a review card is built).
const phishMsg = (verifyLine) => ({
    id: 'notice', kind: 'email', from: { name: 'Payroll', address: 'payroll@carrholme-services.example' },
    to: 'you@carrholme.example', subject: 'Resend the overtime figures', time: '09:00', body: 'Body',
    links: [], attachments: [],
    truth: { isPhish: true, flags: [], ...(verifyLine ? { verifyLine } : {}) }
});
const result = { answers: [{ id: 'notice', verdict: 'verify', score: 50, flags: [] }] };
const VERIFY_LINE = 'You checked, which is half of the answer. The right call here was Report.';

const cardText = ({ verifyLine = null, labels = null } = {}) => {
    document.body.textContent = '';
    const host = document.createElement('div');
    document.body.appendChild(host);
    renderDebrief(host, { result, set: { messages: [phishMsg(verifyLine)], labels }, onFinish() {} });
    const card = host.querySelector('.aw-card-verdict');
    return card ? card.textContent : '';
};

test('phish Verify card prefers the item verifyLine over the flat sound-habit line', () => {
    const labels = { verdictFeedback: { verify: 'You checked first. That is a sound habit.' } };
    const t = cardText({ verifyLine: VERIFY_LINE, labels });
    assert.match(t, /You chose/);
    assert.match(t, /half of the answer/, 'the score-aware verifyLine shows');
    assert.match(t, /right call here was Report/);
    assert.doesNotMatch(t, /sound habit/, 'it wins over the set verdictFeedback.verify');
});

test('phish Verify card with no verifyLine keeps the existing line', () => {
    const t = cardText({ verifyLine: null });
    assert.match(t, /You chose/);
    assert.match(t, /sound habit/, 'the default phish verify line still shows');
    assert.doesNotMatch(t, /half of the answer/);
});

test('genuine Verify card shows the item verifyLine too, as the triage card does', () => {
    const own = 'Safe, but slower. It really was Reuben.';
    document.body.textContent = '';
    const host = document.createElement('div');
    document.body.appendChild(host);
    const msg = { ...phishMsg(own), truth: { isPhish: false, flags: [], verifyLine: own } };
    renderDebrief(host, { result, set: { messages: [msg] }, onFinish() {} });
    const t = host.querySelector('.aw-card-verdict')?.textContent || '';
    assert.match(t, /Safe, but slower\. It really was Reuben\./);
    assert.doesNotMatch(t, /Checking first is fine/, 'the generic genuine line gives way');
});
