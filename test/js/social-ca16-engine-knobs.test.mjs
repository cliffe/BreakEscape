// ca16 engine knobs, all opt-in and additive (behaviour is unchanged when the option is absent):
//   1. {conclusions} in the concern-form feedback lines (names the picks to remove)
//   2. truth.rightCall / truth.tellsLabel in the triage card and the debrief
//   3. resultCopy.stoppedNotReported in the debrief summary
// Run with: node test/js/social-ca16-engine-knobs.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-ca16-knobs-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/concern-form/concern-form-model.js',
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js',
    'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/flip-view.js'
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
const Model = await mod('minigames/concern-form/concern-form-model.js');
const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
const { renderDebrief } = await mod('minigames/episode-runner/debrief-view.js');

// ---- 1. {conclusions} ----
const cfConfig = (strings = {}) => Model.normaliseConfig({
    kinds: [{ id: 'what', label: 'What' }],
    factChips: [{ id: 'f1', kind: 'what', label: 'Fact one' }, { id: 'f2', kind: 'what', label: 'Fact two' }],
    conclusionChips: [{ id: 'c1', label: 'Sam is guilty' }, { id: 'c2', label: 'Careless' }, { id: 'c3', label: 'Rude' }],
    strings
});
const LINE = 'Take out {conclusions}.';

test('{conclusions} names the picked conclusions, quoted, one, two or three', () => {
    const cfg = cfConfig({ feedbackFactsVerdict: LINE });
    const fb = (picks) => { const a = Model.assessReport(cfg, picks); return Model.feedbackFor(cfg, Model.shownTone(a), a); };
    assert.equal(fb(['f1', 'f2', 'c1']), 'Take out ‘Sam is guilty’.');
    assert.equal(fb(['f1', 'f2', 'c1', 'c2']), 'Take out ‘Sam is guilty’ and ‘Careless’.');
    assert.equal(fb(['f1', 'f2', 'c1', 'c2', 'c3']), 'Take out ‘Sam is guilty’, ‘Careless’ and ‘Rude’.');
});

test('{conclusions} is additive: absent token or absent assess changes nothing', () => {
    const plain = cfConfig();
    const a = Model.assessReport(plain, ['f1', 'f2', 'c1']);
    assert.equal(Model.feedbackFor(plain, 'facts_verdict', a), Model.feedbackFor(plain, 'facts_verdict'));
    assert.match(Model.feedbackFor(plain, 'facts_verdict'), /Leave the conclusion out/);
    const tok = cfConfig({ feedbackFactsVerdict: LINE });
    assert.equal(Model.feedbackFor(tok, 'facts_verdict'), LINE, 'no assess: token left as written');
    assert.equal(Model.feedbackFor(tok, 'facts_verdict', Model.assessReport(tok, ['f1'])), 'Take out .', 'no conclusions picked: empty');
});

// ---- 2 and 3. triage and debrief ----
const real = { id: 'colleague', from: { name: 'Priya Shah', address: 'priya@brightwell.example' }, to: 'you@brightwell.example',
    subject: 'Quick favour', time: '09:00', body: 'Can you send the file?', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: false, flags: [], whyFine: { default: 'A genuine colleague.' } } };
const risky = { id: 'risky', from: { name: 'Tarrowby IT', address: 'it@tarrowbey.example' }, to: 'you@brightwell.example',
    subject: 'Scan to keep your sign-in', time: '09:10', body: 'Scan the code.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: true, flags: ['lookalike_domain'], perFlagNote: { lookalike_domain: 'extra e' } } };
const withTruth = (m, extra) => ({ ...m, truth: { ...m.truth, ...extra } });
const awareSet = (messages, over = {}) => ({
    id: 'ca16k', title: 'K', stage: 'training', scoringProfile: 'awareness', verifyVerdict: true, feedbackMode: 'immediate',
    headerPanel: 'off', glossary: 'closed', confirmPrompt: false,
    outcome: { setGlobalPrefix: 'ca16k_', passPercent: 0 }, messages, ...over
});
let current = null;
function open(set, params = {}) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new InboxTriageMinigame(container, { set, social: { triageSets: [set] }, ...params });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init(); scene.start();
    current = scene;
    return scene;
}
const $ = (s, q) => s.container.querySelector(q);
const click = (n) => n.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const pick = (s, id) => click($(s, `.mail-row[data-id="${id}"]`));
const cardText = (s, id) => $(s, `.tri-review-card[data-message-id="${id}"] .tri-card-verdict`)?.textContent ?? '';
function deleteIt(s, id) { pick(s, id); click($(s, '.tri-verdict[data-action="delete"]')); const c = $(s, '.tri-confirm'); if (c) click(c); }

test('truth.rightCall replaces the built right-call sentence; without it the sentence is built', () => {
    const own = 'Replying was the right call: it is Priya, and you asked her.';
    const s = open(awareSet([withTruth(real, { rightCall: own }), risky]));
    click($(s, '.tri-start'));
    deleteIt(s, 'colleague');
    assert.ok(cardText(s, 'colleague').endsWith(own), cardText(s, 'colleague'));
    assert.doesNotMatch(cardText(s, 'colleague'), /The right call was/);
    const d = open(awareSet([real, risky]));
    click($(d, '.tri-start'));
    deleteIt(d, 'colleague');
    assert.match(cardText(d, 'colleague'), /The right call was Trust or Verify\./);
});

test('truth.tellsLabel replaces "What gave them away:" in the triage card and the debrief; default unchanged', () => {
    const TRIMS = { episodeTrims: true, foldResult: true, debriefFollows: true };
    const run = (extra) => {
        const set = awareSet([withTruth(risky, extra), real]);
        const s = open(set, TRIMS);
        click($(s, '.tri-start'));
        pick(s, 'risky');
        click($(s, '.tri-verdict[data-verdict="trust"]'));
        const cardWords = [...s.container.querySelectorAll('.tri-flag-gave .tri-flag-word')].map((e) => e.textContent);
        click($(s, '.tri-next'));
        pick(s, 'colleague');
        click($(s, '.tri-verdict[data-verdict="trust"]'));
        click($(s, '.tri-next'));
        const c = document.createElement('div');
        renderDebrief(c, { result: s.gameResult, set, folded: true, bandHeadline: 'x' });
        const dWords = [...c.querySelectorAll('[data-message-id="risky"] .aw-flag-word')].map((e) => e.textContent.trim());
        return { cardWords, dWords };
    };
    const own = run({ tellsLabel: 'What to look for next time:' });
    assert.ok(own.cardWords.length >= 1 && own.cardWords.every((w) => w === 'What to look for next time:'), own.cardWords.join('|'));
    assert.ok(own.dWords.length >= 1 && own.dWords.every((w) => w === 'What to look for next time:'), own.dWords.join('|'));
    const dflt = run({});
    assert.ok(dflt.cardWords.every((w) => w === 'What gave them away:'));
    assert.ok(dflt.dWords.every((w) => w === 'What gave them away:'));
});

test('resultCopy.stoppedNotReported shows the deletes and denies in the debrief headline; absent or zero adds nothing', () => {
    const result = { phishTotal: 5, phishCaught: 5, reportCount: 2, phishVerified: 1, answers: [], percent: 70 };
    const text = (set, res = result) => { const c = document.createElement('div'); renderDebrief(c, { result: res, set }); return c.querySelector('.aw-summary')?.textContent ?? ''; };
    const base = awareSet([risky, real]);
    const tmpl = '{n} stopped but not reported.';
    assert.match(text({ ...base, resultCopy: { stoppedNotReported: tmpl } }), /Phish caught: 5 of 5.*2 stopped but not reported\./);
    assert.doesNotMatch(text(base), /stopped but not reported/);
    assert.doesNotMatch(text({ ...base, resultCopy: { stoppedNotReported: tmpl } }, { ...result, reportCount: 4 }), /stopped but not reported/, 'none left over: nothing');
});
