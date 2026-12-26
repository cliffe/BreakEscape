// Marks engine display under scoring.choiceBands (the switch): the live review card and row badge
// follow the band of the answer, ring-back included; choice cards at Safe; rule-8 Delete lead.
// Without the switch every card reads as before. Real inbox-triage modules in a jsdom document.
// Run with: node test/js/triage-bands-card-display.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'triage-bands-card-'));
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
const cbmod = await mod('minigames/inbox-triage/triage-callback.js');

const callback = () => ({
    ringMs: 1000,
    options: [
        { id: 'onfile', label: 'Directory', number: 'ext 4417 / 07700 900111', source: 'Directory entry (on file)', onFile: true,
          ringOut: 'The desk line rings out.', answer: { speaker: 'gordon_mcleish', text: 'Yes, I am at the conference.' } },
        { id: 'given', label: 'Caller', number: '07700 900222', source: 'The mobile the caller read out', onFile: false,
          answer: { speaker: 'caller_voice', text: 'Yes, it is me, all fine.' },
          amber: 'You rang the number he handed you, and he vouched for himself.', firstGlobal: 'rang_callers_number' }
    ]
});
const msgs = () => [
    { id: 'call_imp', kind: 'call', callerId: 'Gordon (mobile)', time: '09:20', callback: callback(),
      transcript: [{ who: 'Caller', text: 'Ring this mobile if you must.' }],
      truth: { isPhish: true, flags: ['vish_callback_pressure'], perFlagNote: { vish_callback_pressure: 'talks you out of it' }, ifTrusted: 'He gets the reset.' } },
    { id: 'push_odd', kind: 'push', time: '03:12',
      push: { app: 'Authenticator', request: 'Approve?', account: 'a@b.example', sms: '<b>We see errors</b>, approve the next prompt', smsFrom: 'Quayholt IT' },
      truth: { isPhish: true, flags: ['unrequested_mfa_push'], perFlagNote: { unrequested_mfa_push: 'x' } } }
];
const makeSet = (extra = {}) => ({
    id: 'rb', title: 'Ring back', stage: 'training', scoringProfile: 'awareness', verifyVerdict: true,
    feedbackMode: 'immediate', headerPanel: 'collapsed', glossary: 'closed', channelTells: ['vish_callback_pressure', 'unrequested_mfa_push'],
    outcome: { setGlobalPrefix: 'rb_', passPercent: 60 }, confirmPrompt: false, ...extra, messages: extra.messages || msgs()
});

let current = null;
function open(params = {}, setExtra = {}) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const set = makeSet(setExtra);
    const scene = new InboxTriageMinigame(container, { set, social: { triageSets: [set] }, ...params });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    return scene;
}
const $ = (s, q) => s.container.querySelector(q);
const $$ = (s, q) => [...s.container.querySelectorAll(q)];
const click = (node) => node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const pick = (s, id) => click($(s, `.mail-row[data-id="${id}"]`));
function act(s, id, action) {
    pick(s, id);
    click($(s, `.tri-verdict[data-action="${action}"]`));
    click($(s, '.tri-confirm'));
}
function deps() {
    const d = { timers: [], tones: 0, stops: 0, said: [], globals: [], progress: [] };
    d.callbackDeps = {
        schedule: (fn, ms) => { d.timers.push({ fn, ms }); return d.timers.length; },
        tone: () => { d.tones += 1; return { stop() { d.stops += 1; } }; },
        voice: (sp, t) => d.said.push([sp, t]),
        writeGlobal: (n, v) => d.globals.push([n, v])
    };
    d.onProgress = (a) => d.progress.push(JSON.parse(JSON.stringify(a)));
    return d;
}

const BANDS = { scoring: { choiceBands: true, falseClaimsCost: true } };
const cardOf = (s, id) => $$(s, '.tri-review-card').find((c) => c.dataset.messageId === id);
const rowBadge = (s, id) => $(s, `.mail-row[data-id="${id}"] .mail-row-badge`);
function ringThrough(s, d, id, option) {
    click($(s, `.tri-callback-btn[data-option="${option}"]`));
    d.timers.at(-1).fn();
}

test('item 1 (job 4): under the switch a ring to the caller\'s own number first redraws the card and badge as Safe', () => {
    const d = deps();
    const s = open({ callbackDeps: d.callbackDeps }, BANDS);
    click($(s, '.tri-start'));
    act(s, 'call_imp', 'verify_callback');
    const before = cardOf(s, 'call_imp');
    assert.ok(before.querySelector('.tri-card-verdict').classList.contains('right'), 'a Ring back with nothing rung is the item\'s own Verify: Right');
    const scoreBefore = before.querySelector('.tri-card-score').textContent;
    assert.match(scoreBefore, /: 60 of 100/);
    ringThrough(s, d, 'call_imp', 'given');
    const card = cardOf(s, 'call_imp');
    const v = card.querySelector('.tri-card-verdict');
    assert.ok(v.classList.contains('acceptable'), 'Safe tone after the caller\'s own number');
    assert.equal(v.querySelector('svg, .icon, [class*="mark-"]'), null, 'no tick and no cross at Safe');
    assert.match(v.textContent, /caller's own/);
    assert.match(card.querySelector('.tri-card-score').textContent, /: 40 of 100/, 'the score line is redrawn');
    assert.equal(s._scoreOne(s.messages.find((m) => m.id === 'call_imp')).verdictPoints, 40);
    const badge = rowBadge(s, 'call_imp');
    assert.ok(badge.classList.contains('mail-row-badge-plain'), 'the row badge follows: plain, no tick');
});

test('item 1 (job 4): under the switch a ring to the number on file first stays Right with a tick', () => {
    const d = deps();
    const s = open({ callbackDeps: d.callbackDeps }, BANDS);
    click($(s, '.tri-start'));
    act(s, 'call_imp', 'verify_callback');
    ringThrough(s, d, 'call_imp', 'onfile');
    const v = cardOf(s, 'call_imp').querySelector('.tri-card-verdict');
    assert.ok(v.classList.contains('right'));
    assert.doesNotMatch(v.textContent, /caller's own/);
    assert.ok(rowBadge(s, 'call_imp').classList.contains('mail-row-badge-right'));
});

test('item 1 (job 4): without the switch the ring leaves the card verdict, score and badge byte for byte', () => {
    const d = deps();
    const s = open({ callbackDeps: d.callbackDeps });
    click($(s, '.tri-start'));
    act(s, 'call_imp', 'verify_callback');
    const snap = () => ({ v: cardOf(s, 'call_imp').querySelector('.tri-card-verdict').outerHTML,
        sc: cardOf(s, 'call_imp').querySelector('.tri-card-score').outerHTML, b: rowBadge(s, 'call_imp').outerHTML });
    const before = snap();
    const vNode = cardOf(s, 'call_imp').querySelector('.tri-card-verdict');
    ringThrough(s, d, 'call_imp', 'given');
    assert.deepEqual(snap(), before);
    assert.equal(cardOf(s, 'call_imp').querySelector('.tri-card-verdict'), vNode, 'not even redrawn');
});

// A three-option choice card: passkey is Right, the app is Safe (verdictPoints trust 40 -> 67), a text code Wrong.
const ladder = () => ({
    id: 'c_ladder', kind: 'choice', subject: 'Pick the strongest sign-in',
    choice: { prompt: 'Pick the strongest sign-in this service offers.', options: [
        { id: 'passkey', label: 'A passkey', verdict: 'report' },
        { id: 'app', label: 'The authenticator app', verdict: 'trust' },
        { id: 'sms', label: 'A text code', verdict: 'delete' }
    ] },
    truth: { isPhish: true, flags: [], correct: 'report', verdictPoints: { trust: 40, delete: 0 }, ifTrusted: 'A text code can be relayed.', reportReply: 'A passkey cannot be phished.' }
});
function choose(s, id, optionId) {
    pick(s, id);
    click($(s, `.tri-choice-option[data-action="${optionId}"]`));
}

test('item 2: under the switch a Safe choice names the better option but not "What could go wrong"', () => {
    const s = open({}, { ...BANDS, messages: [ladder()] });
    click($(s, '.tri-start'));
    choose(s, 'c_ladder', 'app');
    const card = cardOf(s, 'c_ladder');
    assert.equal(s._scoreOne(s.messages[0]).score, 67);
    assert.match(card.querySelector('.tri-card-verdict').textContent, /Safe, but not the best choice here\./);
    assert.ok(card.querySelector('.tri-card-verdict').classList.contains('acceptable'));
    assert.match(card.querySelector('.tri-choice-better').textContent, /^The better choice: A passkey$/);
    assert.equal(card.querySelector('.tri-if-trusted'), null, 'nothing went wrong at Safe');
    assert.equal(card.querySelector('.tri-choice-why'), null);
});

test('item 2: under the switch a Wrong choice still shows both; the Right one shows why', () => {
    let s = open({}, { ...BANDS, messages: [ladder()] });
    click($(s, '.tri-start'));
    choose(s, 'c_ladder', 'sms');
    let card = cardOf(s, 'c_ladder');
    assert.match(card.querySelector('.tri-card-verdict').textContent, /You chose A text code\. Not the right choice here\.$/);
    assert.ok(card.querySelector('.tri-choice-better'));
    assert.match(card.querySelector('.tri-if-trusted').textContent, /^What could go wrong: /);
    assert.ok(card.querySelector('.tri-card-verdict').classList.contains('wrong'));
    s = open({}, { ...BANDS, messages: [ladder()] });
    click($(s, '.tri-start'));
    choose(s, 'c_ladder', 'passkey');
    card = cardOf(s, 'c_ladder');
    assert.match(card.querySelector('.tri-choice-why').textContent, /^Why: A passkey/);
    assert.equal(card.querySelector('.tri-choice-better'), null);
});

test('item 2: without the switch the same pick reads as before (wrong: better and what could go wrong)', () => {
    const s = open({}, { messages: [ladder()] });
    click($(s, '.tri-start'));
    choose(s, 'c_ladder', 'app');
    const card = cardOf(s, 'c_ladder');
    assert.match(card.querySelector('.tri-card-verdict').textContent, /You chose .*\. Not the best choice here\.$/);
    assert.ok(card.querySelector('.tri-card-verdict').classList.contains('wrong'));
    assert.ok(card.querySelector('.tri-choice-better'));
    assert.match(card.querySelector('.tri-if-trusted').textContent, /^What could go wrong: A text code can be relayed\.$/);
});

// Rule 8 (harm already under way): a reset nobody asked for. Delete is Wrong (0) under the switch.
const resetMail = (extraTruth = {}) => ({
    id: 'e_reset', from: { name: 'Service desk', address: 'desk@quayholt.example' }, to: 'you@quayholt.example', time: '08:10',
    subject: 'Your password was changed', body: 'Your password was changed at 02:14.',
    truth: { isPhish: true, flags: [], verdictPoints: { delete: 0 }, ifTrusted: 'Whoever changed it is still in your account.', ...extraTruth }
});
const plainPhish = () => ({
    id: 'e_plain', from: { name: 'IT', address: 'it@quayh0lt.example' }, to: 'you@quayholt.example', time: '08:20',
    subject: 'Reset now', body: 'Click here.', truth: { isPhish: true, flags: [], ifTrusted: 'They get your password.' }
});

test('item 3: under the switch a rule-8 Delete leads with "Deleting it doesn\'t stop this"', () => {
    const s = open({}, { ...BANDS, messages: [resetMail(), plainPhish()] });
    click($(s, '.tri-start'));
    act(s, 'e_reset', 'delete');
    const card = cardOf(s, 'e_reset');
    assert.equal(s._scoreOne(s.messages[0]).verdictPoints, 0);
    assert.equal(card.querySelector('.tri-if-trusted').textContent,
        "Deleting it doesn't stop this: Whoever changed it is still in your account.");
    assert.ok(card.querySelector('.tri-card-verdict').classList.contains('wrong'));
    // A Safe Delete (40, not rule 8) keeps "What this one was after".
    act(s, 'e_plain', 'delete');
    assert.match(cardOf(s, 'e_plain').querySelector('.tri-if-trusted').textContent, /^What this one was after: /);
});

test('item 3: without the switch the same Delete keeps "What this one was after"', () => {
    const s = open({}, { messages: [resetMail(), plainPhish()] });
    click($(s, '.tri-start'));
    act(s, 'e_reset', 'delete');
    assert.equal(cardOf(s, 'e_reset').querySelector('.tri-if-trusted').textContent,
        'What this one was after: Whoever changed it is still in your account.');
});

test('item 4: a rule-8 Delete with no line of its own is not called "Safe" on the card under the switch', () => {
    let s = open({}, { ...BANDS, messages: [resetMail()] });
    click($(s, '.tri-start'));
    act(s, 'e_reset', 'delete');
    const line = cardOf(s, 'e_reset').querySelector('.tri-card-verdict').textContent;
    assert.match(line, /^You chose Delete\. Not this time\. This one shows something has already happened\. /);
    assert.doesNotMatch(line, /Safe/);
    s = open({}, { messages: [resetMail()] });
    click($(s, '.tri-start'));
    act(s, 'e_reset', 'delete');
    assert.match(cardOf(s, 'e_reset').querySelector('.tri-card-verdict').textContent, /Safe, but not reported\./);
});

test('item 4: the pre/post brief says a real one loses the 40 on a wrong choice, under the switch only', () => {
    const real = { id: 'r1', from: { name: 'Sam', address: 'sam@quayholt.example' }, to: 'you@quayholt.example', subject: 'Rota', time: '09:05', body: 'Hi.',
        truth: { isPhish: false, flags: [], whyFine: { default: 'Fine.' } } };
    const brief = (scoring) => {
        const s = open({}, { stage: 'pre', feedbackMode: 'end', scoring, messages: [plainPhish(), real] });
        return $(s, '.tri-brief-score')?.textContent ?? null;
    };
    // This made-up set has its own pass mark of 60, so the brief opens with that.
    const base = 'You need 60% to pass this check. If you fall short, you can try again from the course page while the check is open to you. Each message is marked out of 100: 60 for the right choice and 40 for the signs. A real one keeps the 40 if you tick nothing';
    assert.equal(brief({ falseClaimsCost: true }), `${base}.`);
    assert.equal(brief(BANDS.scoring), `${base}, unless the choice is wrong.`);
});
