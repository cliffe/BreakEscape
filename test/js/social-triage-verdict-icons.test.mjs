// Renamed verdict buttons carry no judging icons (awareness), page items are called pages, and the result
// grid's left-out answers have their own sentence. Run with: node test/js/social-triage-verdict-icons.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-triage-verdict-icons-'));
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
const kinds = await mod('minigames/inbox-triage/triage-kinds.js');
const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
const scoring = await mod('minigames/inbox-triage/triage-scoring.js');
const { itemNounOf, setNounOf } = kinds;

// ── fixtures ─────────────────────────────────────────────────────────────────────────────────
const mail = (id, isPhish, extra = {}) => ({
    id, from: { name: 'Sender', address: `${id}@x.example` }, to: 'you@brightwell.example', subject: `Subject ${id}`, time: '09:00',
    body: 'Please look at this.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: isPhish ? { isPhish: true, flags: ['senderTrust'], perFlagNote: { senderTrust: 'odd sender' } }
        : { isPhish: false, flags: [], whyFine: { default: 'A genuine message.' } }, ...extra
});
const call = (id) => ({ id, kind: 'call', callerId: 'Gordon, Claims', time: '09:20', transcript: [{ who: 'Caller', text: 'Can you reset it?' }],
    truth: { isPhish: false, flags: [], whyFine: { default: 'Gordon is genuine.' } } });
const choiceCard = (id, truthExtra = {}) => ({ id, kind: 'choice', subject: 'A decision', time: '09:40', body: 'What do you do?',
    choice: { prompt: 'What do you do?', options: [{ id: 'go', label: 'Go ahead', verdict: 'trust' }, { id: 'tell', label: 'Tell security', verdict: 'report' }] },
    truth: { isPhish: false, flags: [], whyFine: { default: 'Fine.' }, ...truthExtra } });
const setOf = (messages, over = {}) => ({
    id: 'hl', title: 'HL', stage: 'mission', scoringProfile: 'awareness', verifyVerdict: true, feedbackMode: 'immediate', confirmPrompt: false,
    headerPanel: 'collapsed', glossary: 'closed', channelTells: ['vish_callback_pressure'],
    outcome: { setGlobalPrefix: 'hl_', passPercent: 0 }, messages, ...over
});

let current = null;
function open(set) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const s = new InboxTriageMinigame(container, { set, social: { triageSets: [set] }, skin: 'awareness' });
    s._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = s;
    s.init();
    s.start();
    current = s;
    click(container.querySelector('.tri-start'));
    return s;
}
const $ = (s, q) => s.container.querySelector(q);
const $$ = (s, q) => [...s.container.querySelectorAll(q)];
const click = (n) => n.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const pick = (s, id) => click($(s, `.mail-row[data-id="${id}"]`));
const buttons = (s) => $$(s, '.tri-actions .tri-verdict');
const icons = (s) => buttons(s).map((b) => b.querySelector('img.tri-icon')?.getAttribute('src').split('/').pop() || null);
function answer(s, id, action) {
    pick(s, id);
    click($(s, `.tri-verdict[data-action="${action}"]`));
    const confirm = $(s, '.tri-confirm');
    if (confirm) click(confirm);
}
const STANDARD = ['mark-tick.png', 'mark-exclamation.png', 'mark-cross.png', 'mark-question.png'];
const RENAMED = { trust: 'Carry on', report: 'Close and report', delete: 'Go the trusted way' };
const page = (id, isPhish) => ({ ...mail(id, isPhish, isPhish ? {} : { truth: { isPhish: false, flags: [], whyFine: { default: 'A real one.' } } }), kind: 'page', page: { state: 'page', url: 'https://x.example/', title: id, fields: [] } });

test('renamed awareness set: no icons on any verdict button', () => {
    for (const over of [{ verdictLabels: RENAMED }, { labels: { verdict: { delete: { label: 'Bin it' } } } }]) {
        const s = open(setOf([mail('a', true)], over));
        pick(s, 'a');
        assert.deepEqual(icons(s), [null, null, null, null]);
        assert.ok(buttons(s).every((b) => b.classList.contains('tri-verdict-plain')));
    }
});

test('standard awareness set, standard words restated, and analyst set keep their icons', () => {
    const same = { verdictLabels: { trust: 'Trust', report: 'Report', delete: 'Delete' }, labels: { verdict: { trust: { hint: 'Own hint.' } } } };
    for (const over of [{}, same]) {
        const s = open(setOf([mail('a', true)], over));
        pick(s, 'a');
        assert.deepEqual(icons(s), STANDARD);
    }
    const s = open(setOf([mail('a', true)], { scoringProfile: 'analyst', verdictLabels: RENAMED }));
    pick(s, 'a');
    assert.deepEqual(icons(s), STANDARD.slice(0, 3));
});

test('the rule is per button row: renamed call buttons do not strip the email row', () => {
    const s = open(setOf([mail('a', true), call('c')], { labels: { callActions: { comply: { label: 'Let them in' } } } }));
    pick(s, 'c');
    assert.deepEqual(icons(s), [null, null, null, null]);
    pick(s, 'a');
    assert.deepEqual(icons(s), STANDARD);
});

test('result icons stay after a renamed verdict is locked', () => {
    const s = open(setOf([mail('a', true), mail('b', false)], { verdictLabels: RENAMED }));
    answer(s, 'a', 'report');
    assert.ok($(s, '.mail-row[data-id="a"] img'));
});

test('a page is called a page, a Wi-Fi list a network', () => {
    const wifi = { kind: 'page', page: { state: 'wifiList' } };
    assert.equal(itemNounOf(mail('a', true)), 'message');
    assert.equal(itemNounOf(page('p', true)), 'page');
    assert.equal(itemNounOf(wifi), 'network');
    assert.deepEqual(setNounOf([page('p', true), mail('a', true)]), ['message', 'messages']);
    assert.deepEqual(setNounOf([page('p', true), wifi]), ['item', 'items']);

    const s = open(setOf([page('p', false)]));
    assert.equal($(s, '.mail-list').getAttribute('aria-label'), 'Pages');
    answer(s, 'p', 'report');
    const card = $(s, '.tri-actions').textContent;
    assert.match(card, /genuine page/);
    assert.match(card, /Score for this page/);
    assert.doesNotMatch(card, /message/i);

    const fb = scoring.genuineFeedback({ messages: [page('p', false)], answers: [{ id: 'p', verdict: 'delete' }] });
    assert.match(scoring.genuineFeedbackText(fb, { detail: true }).items[0].text, /p/);
    const both = scoring.genuineFeedback({ messages: [page('p', false)], answers: [{ id: 'p', verdict: 'report' }] });
    assert.match(scoring.genuineFeedbackText(both, { detail: false }).cost, /real page/);
});

test('result grid: awareness puts answers left out of the count in their own sentence', () => {
    for (const [profile, wanted] of [['awareness', /1 of 2 \(1 reported\)\. 1 more was deleted without reporting\./],
        ['analyst', /1 of 2 \(1 reported; 1 deleted without reporting\)/]]) {
        const s = open(setOf([mail('a', true), mail('b', true)], {
            scoringProfile: profile, resultCopy: { caughtBreakdown: true }, scoring: { deleteCountsAsCaught: false }
        }));
        answer(s, 'a', 'report');
        answer(s, 'b', 'delete');
        click($(s, '.tri-actions .tri-next'));
        assert.match(s.container.querySelector('.tri-result').textContent, wanted);
    }
});

test('a sign ticked on an answer left out of the count reads "You ticked:", not "Caught:"', () => {
    for (const [profile, rule, verdict, word] of [['awareness', false, 'delete', 'You ticked:'], ['awareness', false, 'report', 'Caught:'],
        ['awareness', undefined, 'delete', 'Caught:'], ['analyst', false, 'delete', 'Caught:']]) {
        const set = setOf([mail('a', true)], { scoringProfile: profile, scoring: { deleteCountsAsCaught: rule } });
        const s = open(set);
        s.answers.set('a', { verdict, flags: ['senderTrust'] });
        const row = s._flagRow(set.messages[0], 'senderTrust', true, 'odd sender');
        assert.equal(row.querySelector('.tri-flag-word').textContent, word);
    }
});

test('leftOutOfCaught agrees with the count for every verdict', () => {
    for (const rules of [{}, { deleteCountsAsCaught: false }, { headlineUsesCaughtVerdicts: true }]) {
        for (const verdict of ['trust', 'report', 'delete', 'verify']) {
            const set = setOf([mail('a', true)], { scoring: rules, outcome: { messageCaughtVerdicts: { a: ['report'] } } });
            const r = scoring.scoreTriage({ messages: set.messages, answers: [{ id: 'a', verdict, flags: [] }], profile: 'awareness',
                scoring: rules, caughtVerdicts: set.outcome.messageCaughtVerdicts });
            assert.equal(scoring.leftOutOfCaught(set, 'a', verdict), verdict !== 'trust' && r.phishCaught === 0, `${JSON.stringify(rules)} ${verdict}`);
        }
    }
});

test('a genuine item that was reported shows no tick in Cyber Aware; marks and the analyst view are unchanged', () => {
    for (const [profile, plain] of [['awareness', true], ['analyst', false]]) {
        const s = open(setOf([mail('real', false), mail('trap', true)], { scoringProfile: profile }));
        answer(s, 'real', 'report');
        const src = (n) => n?.getAttribute('src').split('/').pop() || null;
        const badge = $(s, '.mail-row[data-id="real"] .mail-row-badge');
        assert.equal(src(badge.querySelector('img')), plain ? null : 'mark-tick.png');
        assert.equal(badge.classList.contains('mail-row-badge-plain'), plain);
        assert.equal(src($(s, '.tri-card-verdict img')), plain ? null : 'mark-tick.png');
        answer(s, 'trap', 'report');
        assert.equal(src($(s, '.mail-row[data-id="trap"] .mail-row-badge img')), 'mark-tick.png');
        assert.equal(src($(s, '.tri-card-verdict img')), 'mark-tick.png');
        const items = [...s._itemList().querySelectorAll('.tri-item')];
        assert.equal(items[0].querySelector('img').classList.contains('tri-icon-blank'), plain);
        assert.equal(items[1].querySelector('img').classList.contains('tri-icon-blank'), false);
    }
});
