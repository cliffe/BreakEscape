// Inbox triage overlay (SE design 05 N1, N2, N3, N7 UI; packet P3-B): brief, sort, chip sheet,
// review cards, result, Close and Esc, header panel and link status. Uses the real overlay
// base classes, MailReader and scorer in a jsdom document, with the 05 worked example as data.
// Run with: bundle exec node --test test/js/social-triage-ui.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

// batch 13 item 6: the no-ticks confirm prompt is on by default now. These tests predate it and
// press Confirm once expecting a lock, so their sets pin it off unless they name it themselves.
const withOneConfirm = (set) => (set && typeof set === 'object' && !('confirmPrompt' in set) ? { ...set, confirmPrompt: false } : set);

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'social-triage-ui-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'utils/global-condition.js', 'utils/parse-literal.js','minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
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
const ended = [];
window.MinigameFramework = { currentMinigame: null, endMinigame(success, result) { ended.push({ success, result }); } };
window.gameState = { globalVariables: {} };

const { InboxTriageMinigame } = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/inbox-triage-minigame.js')));

// ── the 05 worked example ─────────────────────────────────────────────────────
const msgs = () => [
    { id: 'm1_it', from: { name: 'IT Helpdesk', address: 'it@ledgerwell.example' }, to: 'you@ledgerwell.example',
      subject: 'Your new laptop', time: '08:05', body: 'Your laptop is ready.',
      auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass', envelopeFrom: 'ledgerwell.example', replyTo: 'it@ledgerwell.example' },
      truth: { isPhish: false, flags: [], whyFine: { default: 'Address matches IT, all checks pass, and you were expecting a laptop.' } } },
    { id: 'm2_payroll', from: { name: 'Ledgerwell Payroll', address: 'payroll@ledgerwell-hr.example' }, to: 'you@ledgerwell.example',
      subject: 'Verify your bank details today', time: '09:12', body: 'Confirm your bank details today.\n{{link:verify}}',
      links: [{ id: 'verify', text: 'ledgerwell.example/payroll', destination: 'https://ledgerwell-hr.example/login' }],
      auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass', envelopeFrom: 'bounce.ledgerwell-hr.example', replyTo: 'payroll@ledgerwell-hr.example' },
      truth: { isPhish: true, flags: ['senderTrust', 'linkCredible', 'urgencyCalibrated'],
        perFlagNote: { senderTrust: 'ledgerwell-hr is not ledgerwell', linkCredible: 'The text says ledgerwell.example', urgencyCalibrated: "'Today' is the pressure" },
        headerNote: 'All three passed because the sender owns the look-alike domain.',
        ifTrusted: 'Clicking would send your payroll login to a page the sender controls.',
        reportReply: 'Thanks. Confirmed as a phish.' } },
    { id: 'm3_parcel', from: { name: 'Parcel Desk', address: 'delivery.notice4421@mailbox.example' }, to: 'you@ledgerwell.example',
      subject: 'Delivery failed', time: '09:30', body: 'Dear customer, see attached.', attachments: [{ label: 'label.zip', kind: 'archive' }],
      auth: { spf: 'fail', dkim: 'none', dmarc: 'fail' },
      truth: { isPhish: true, flags: ['senderTrust', 'addressedTo', 'attachmentPlausible'],
        perFlagNote: { senderTrust: 'free mailbox', addressedTo: 'Dear customer', attachmentPlausible: 'a zip' },
        ifTrusted: 'Opening it could run the sender\'s code.' } },
    { id: 'm4_jed', from: { name: 'Jed Baker', address: 'j.baker@ledgerwell.example' }, to: 'you@ledgerwell.example',
      subject: 'Friday balance sheet', time: '08:40', body: 'Can you check the profit line?', forwardedBy: 'a colleague',
      attachments: [{ label: 'Q3_balance_sheet.xlsx', kind: 'spreadsheet' }],
      auth: { spf: 'fail', dkim: 'pass', dmarc: 'pass', summary: 'SPF failed, but DKIM and DMARC passed. A plain forward often does this.' },
      truth: { isPhish: false, flags: [], whyFine: { senderAuth: 'SPF failed, yet DKIM and DMARC passed.', default: 'Sender matches Jed.' } } }
];
const makeSet = (over = {}) => ({
    id: 'demo_4', title: 'Demo', stage: 'mission', scoringProfile: 'analyst', feedbackMode: 'immediate',
    headerPanel: 'collapsed', glossary: 'closed', chipStyle: 'plain', outcome: { setGlobalPrefix: 'triage_', passPercent: 60 },
    messages: msgs(), ...over
});

let current = null;
function open(set, params = {}) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    set = withOneConfirm(set);
    const scene = new InboxTriageMinigame(container, { set, social: { triageSets: [set] }, ...params });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    ended.length = 0;
    return scene;
}
const $ = (s, q) => s.container.querySelector(q);
const $$ = (s, q) => [...s.container.querySelectorAll(q)];
const click = (node) => node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const esc = () => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
const state = (s) => s.getTestState().triage;

function pick(s, id) { click($(s, `.mail-row[data-id="${id}"]`)); }
function verdict(s, id, v, chips = []) {
    pick(s, id);
    click($(s, `.tri-verdict[data-verdict="${v}"]`));
    for (const c of chips) { const i = $(s, `input[data-chip="${c}"]`); i.checked = true; i.dispatchEvent(new window.Event('change', { bubbles: true })); }
    click($(s, '.tri-confirm'));
}
function playWorkedExample(s) {
    click($(s, '.tri-start'));
    verdict(s, 'm1_it', 'trust');
    verdict(s, 'm2_payroll', 'report', ['senderTrust', 'linkCredible', 'attachmentPlausible']);
    verdict(s, 'm3_parcel', 'delete', ['senderTrust', 'addressedTo']);
    verdict(s, 'm4_jed', 'report', ['senderAuth']);
}

test('brief first: stage wording, three buttons explained, Start moves to Sort', () => {
    const s = open(makeSet());
    assert.equal(state(s).step, 'brief');
    assert.match($(s, '.tri-brief').textContent, /Inbox check: 4 messages/);
    assert.match($(s, '.tri-brief').textContent, /feedback after each message/);
    assert.deepEqual([...$(s, '.tri-brief-buttons').querySelectorAll('dt')].map((d) => d.textContent), ['Trust', 'Report', 'Delete']);
    assert.match($(s, '.tri-brief').textContent, /Right call is most of the score/);
    click($(s, '.tri-start'));
    assert.equal(state(s).step, 'sort');
    // Real checks have no pass mark of their own (passPercent 0); a check with one is in ca-marks-wording.
    const noMark = { setGlobalPrefix: 'triage_{stage}_', passPercent: 0 };
    const pre = open(makeSet({ stage: 'pre', feedbackMode: 'end', outcome: noMark }));
    assert.match($(pre, '.tri-brief').textContent, /just to see where you are/);
    // A completion-scored check must not claim the right call is "most of the score" (check forms):
    // that weighting is only true of a scored round (mission/training), not a pre/post check.
    assert.doesNotMatch($(pre, '.tri-brief').textContent, /Right call is most of the score/);
    assert.match($(pre, '.tri-brief').textContent, /Finishing the check is what counts/);
    const post = open(makeSet({ stage: 'post', feedbackMode: 'end', outcome: noMark }));
    assert.doesNotMatch($(post, '.tri-brief').textContent, /Right call is most of the score/);
    assert.match($(post, '.tri-brief').textContent, /Finishing the check is what counts/);
});

test('brief: a message the player never sent is left out without a word; one that could not be replayed is mentioned', () => {
    const own = { id: 'mine', kind: 'playerSent', targetId: 'quinn' };
    const s = open(makeSet({ messages: [...msgs(), own] }));
    assert.deepEqual(s.skipped, [{ id: 'mine', reason: 'no-sent-record' }]);
    assert.equal($(s, '.tri-brief-note'), null);
    s.skipped = [{ id: 'mine', reason: 'no-tells' }];
    $(s, '.tri-brief').innerHTML = '';
    s._renderBrief();
    assert.match($(s, '.tri-brief-note').textContent, /could not be replayed/);
});

test('E5-7: the awareness result pointer line is worded for the kind of set', () => {
    // An email/inbox set keeps the "next messages you get at work" wording.
    const email = open(makeSet({ scoringProfile: 'awareness' }));
    assert.match(email._awarenessWeakestLine(), /messages you get at work/i);
    // A page/sign-in set talks about the address bar, not messages.
    const page = open(makeSet({ scoringProfile: 'awareness', channelTells: ['lookalike_domain'], messages: [
        { id: 'p1', kind: 'page', page: { url: 'https://quayholt-sso.example/', heading: 'Sign in', fields: ['Work email', 'Password'], button: 'Sign in' },
          truth: { isPhish: true, flags: ['lookalike_domain'] } }
    ] }));
    assert.match(page._awarenessWeakestLine(), /address bar/i);
    assert.doesNotMatch(page._awarenessWeakestLine(), /messages you get at work/i);
    // A call/prompt queue talks about callers and prompts.
    const call = open(makeSet({ scoringProfile: 'awareness', channelTells: ['vish_callback_pressure'], messages: [
        { id: 'c1', kind: 'call', callerId: 'Helpdesk', transcript: [{ who: 'Caller', text: 'Hi' }],
          truth: { isPhish: true, flags: ['vish_callback_pressure'] } }
    ] }));
    assert.match(call._awarenessWeakestLine(), /caller|prompt|voicemail/i);
    assert.doesNotMatch(call._awarenessWeakestLine(), /messages you get at work/i);
});

test('Sort: list in authored order, both address and name shown, link hover pins the destination', () => {
    const s = open(makeSet());
    click($(s, '.tri-start'));
    assert.deepEqual(state(s).messages.map((m) => m.id), ['m1_it', 'm2_payroll', 'm3_parcel', 'm4_jed']);
    pick(s, 'm2_payroll');
    assert.match($(s, '.mail-from-name').textContent, /Ledgerwell Payroll/);
    assert.match($(s, '.mail-from-address').textContent, /payroll@ledgerwell-hr\.example/);
    const link = $(s, '.mail-chip-link');
    assert.equal(link.textContent.includes('ledgerwell.example/payroll'), true);
    link.dispatchEvent(new window.MouseEvent('mouseenter'));
    assert.equal(state(s).linkNote, 'This would have gone to: https://ledgerwell-hr.example/login');
    click(link);
    assert.equal($(s, '.mail-link-status').textContent, 'This would have gone to: https://ledgerwell-hr.example/login');
    assert.equal(window.location.href.includes('ledgerwell-hr'), false);
});

test('phone group 9: the link line sits at the top of the pinned verdict row, not behind it', () => {
    const s = open(makeSet());
    click($(s, '.tri-start'));
    pick(s, 'm2_payroll');
    const row = $(s, '.tri-actions-open');
    assert.equal(row.firstElementChild, $(s, '.mail-link-status'));
    assert.equal(s.reader.readPane.querySelectorAll('.mail-link-status').length, 1);
    click($(s, '.mail-chip-link'));
    assert.match(row.firstElementChild.textContent, /^This would have gone to: /);
    const css = readFileSync(new URL('../../public/break_escape/css/inbox-triage-minigame.css', import.meta.url), 'utf8');
    assert.match(css, /\.triage-client \.tri-actions-open \.mail-link-status \{ position: static;/);
});

test('P49: a tapped link the grown verdict row would cover is scrolled clear of it; a hover never scrolls', () => {
    const s = open(makeSet());
    click($(s, '.tri-start'));
    pick(s, 'm2_payroll');
    const pane = s.reader.readPane;
    const row = $(s, '.tri-actions-open');
    const link = $(s, '.mail-chip-link');
    const scrolls = [];
    pane.scrollTo = ({ top }) => { scrolls.push(top); pane.scrollTop = top; };
    const rect = (top, bottom) => () => ({ top, bottom, left: 0, right: 300, width: 300, height: bottom - top });
    pane.getBoundingClientRect = rect(100, 350);
    // the row is 68 px, and 104 px once the link line shows
    const line = $(s, '.mail-link-status');
    row.getBoundingClientRect = () => rect(line.textContent ? 246 : 282, 350)();
    link.getBoundingClientRect = () => rect(240 - pane.scrollTop, 278 - pane.scrollTop)();

    link.dispatchEvent(new window.MouseEvent('mouseenter'));
    assert.deepEqual(scrolls, [], 'a hover leaves the pane alone');
    click(link);
    assert.deepEqual(scrolls, [38], 'the least that puts its foot 6 px above the row');
    click(link);
    assert.equal(scrolls.length, 1, 'already clear: no more scrolling');

    // Touch: the row grew under the finger, so the click lands on the link line
    pane.scrollTop = 0;
    link.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }));
    click(line);
    assert.deepEqual(scrolls, [38, 38]);

    // A press on the row itself is not a link tap
    pane.scrollTop = 0;
    click(line);
    assert.equal(scrolls.length, 2);
});

test('the chip list: seven factors then Nothing looks wrong; none is exclusive; Esc closes it first and locks nothing', () => {
    const s = open(makeSet());
    click($(s, '.tri-start'));
    pick(s, 'm1_it');
    click($(s, '.tri-verdict[data-verdict="trust"]'));
    let sheet = state(s).sheet;
    assert.equal(sheet.open, true);
    assert.equal(sheet.chips.length, 8);
    assert.deepEqual(sheet.chips.map((c) => c.id).slice(0, 7), ['senderTrust', 'senderAuth', 'addressedTo', 'pretextRelevant', 'attachmentPlausible', 'urgencyCalibrated', 'linkCredible']);
    assert.equal(sheet.chips[7].id, 'none');
    assert.match(sheet.chips[0].label, /sender's address doesn't match/);
    assert.deepEqual(state(s).verdictButtons, ['trust', 'report', 'delete']);
    assert.ok(s.getTestState().overlay.layers.includes('chip-sheet'));

    const a = $(s, 'input[data-chip="addressedTo"]');
    a.checked = true; a.dispatchEvent(new window.Event('change'));
    const none = $(s, 'input[data-chip="none"]');
    none.checked = true; none.dispatchEvent(new window.Event('change'));
    assert.equal(a.checked, false);
    a.checked = true; a.dispatchEvent(new window.Event('change'));
    assert.equal(none.checked, false);

    esc();
    assert.equal(state(s).sheet.open, false);
    assert.equal(state(s).answered, 0);
    assert.equal(ended.length, 0);                    // Esc closed the sheet, not the overlay
    assert.equal(state(s).step, 'sort');
    // a verdict is locked on confirm: the buttons are gone for that message
    click($(s, '.tri-verdict[data-verdict="trust"]'));
    click($(s, '.tri-confirm'));
    assert.equal(state(s).messages[0].verdict, 'trust');
    assert.equal($(s, '.tri-verdict'), null);
    // F-E19-3: immediate mode drops the separate "Your verdict: … Locked in." line; the review
    // card's verdict line is the single confirmation.
    assert.equal($(s, '.tri-locked'), null);
    assert.match($(s, '.tri-card-verdict').textContent, /You chose Trust\./);
});

test('truth.ifDeleted replaces ifTrusted after a Delete only (ca07: the money never went)', () => {
    for (const [v, want, not] of [['delete', /What this one was after: The harm it wanted\./, /The harm was done/], ['trust', /What would have happened: The harm was done\./, /The harm it wanted/]]) {
        const messages = msgs();
        Object.assign(messages.find((m) => m.id === 'm3_parcel').truth, { ifTrusted: 'The harm was done.', ifDeleted: 'The harm it wanted.' });
        const s = open(makeSet({ messages }));
        click($(s, '.tri-start'));
        verdict(s, 'm3_parcel', v, ['senderTrust']);
        const text = $(s, '.tri-review-card').textContent;
        assert.match(text, want);
        assert.doesNotMatch(text, not);
    }
});

test('immediate feedback: the review card names caught, missed and false flags and what would have happened', () => {
    const s = open(makeSet());
    click($(s, '.tri-start'));
    verdict(s, 'm2_payroll', 'report', ['senderTrust', 'linkCredible', 'attachmentPlausible']);
    const card = state(s).review.cards[0];
    assert.deepEqual(card.caught, ['senderTrust', 'linkCredible']);
    assert.deepEqual(card.missed, ['urgencyCalibrated']);
    assert.deepEqual(card.falseClaims, ['attachmentPlausible']);
    const text = $(s, '.tri-review-card').textContent;
    assert.match(text, /Right call: reported/);
    assert.match(text, /Caught:.*Sender address doesn't match the display name/);
    // F-E9-6: the verdict (Report on a phish) is right, so an un-ticked tell reads "Also worth
    // noticing:", not a red "Missed:".
    assert.match(text, /Also worth noticing:.*Unexpected urgency/);
    assert.doesNotMatch(text, /Missed:/);
    assert.match(text, /Not a flag here:/);
    assert.match(text, /Header note: All three passed/);
    assert.match(text, /IT Security: Thanks\. Confirmed as a phish\./);
    assert.match(text, /Score for this message: 73 of 100/);

    verdict(s, 'm3_parcel', 'delete', ['senderTrust', 'addressedTo']);
    assert.match($(s, '.tri-review-card').textContent, /Safe, but not reported/);
    assert.match($(s, '.tri-review-card').textContent, /What this one was after: Opening it/);
    verdict(s, 'm4_jed', 'report', ['senderAuth']);
    assert.match($(s, '.tri-review-card').textContent, /real\. Reporting when you're unsure is safe/);
    const mark = $(s, '.tri-card-verdict');
    assert.ok(mark.classList.contains('acceptable'));
    assert.equal(mark.classList.contains('wrong'), false);
    assert.match($(s, '.tri-review-card').textContent, /SPF failed, yet DKIM and DMARC passed/);
    assert.equal(state(s).step, 'sort');                // immediate: no review step, "See result" on the last card
    assert.equal($(s, '.tri-next').textContent, 'Next message');
});

test('the worked example: analyst 68 Getting there, with the headline numbers and skill breakdown', () => {
    const s = open(makeSet());
    playWorkedExample(s);
    assert.equal($(s, '.tri-verdict'), null);            // every verdict is locked
    click($(s, '.tri-next'));
    assert.equal(state(s).step, 'result');
    const r = state(s).result;
    assert.equal(r.percent, 68);
    assert.match(r.headline, /^Getting there/);
    assert.equal(r.phishCaught, 2);
    assert.equal(r.reportRate, 0.5);
    assert.equal(r.falseAlarms, 1);
    const nums = Object.fromEntries($$(s, '.tri-numbers dd').map((d) => [d.dataset.number, d.textContent]));
    assert.equal(nums.phishCaught, '2 of 2');
    assert.equal(nums.reported, '1 of 2');
    assert.equal(nums.realTrusted, '1 of 2');
    assert.equal(nums.falseAlarms, '1');
    assert.match($(s, '.tri-skills').textContent, /Sender address: caught 2 of 2/);
    assert.match($(s, '.tri-skills').textContent, /Links: caught 1 of 1/);
    assert.match($(s, '.tri-weakest').textContent, /Weakest skills: Pressure and Attachments \(caught 0 of 1 each\)/);
    assert.equal(state(s).result.pass, true);
    assert.equal($(s, '.tri-again'), null, '68 meets passPercent 60: no retry');
});

test('result with no flags ticked hides the per-factor breakdown, leaving only the "nothing to grade" note (R6 triage card)', () => {
    const s = open(makeSet());
    click($(s, '.tri-start'));
    verdict(s, 'm1_it', 'trust');
    verdict(s, 'm2_payroll', 'report');   // right call, no chips
    verdict(s, 'm3_parcel', 'delete');    // no chips
    verdict(s, 'm4_jed', 'report');       // no chips
    click($(s, '.tri-next'));
    assert.equal(state(s).step, 'result');
    // No flag ticked anywhere, so the "Sender address: caught 0 of N" lines must not print.
    assert.equal($(s, '.tri-skills'), null, 'no skill-by-skill breakdown when no flag was ticked');
    assert.match($(s, '.tri-weakest').textContent, /nothing to grade skill by skill/i);
    assert.doesNotMatch($(s, '.tri-weakest').textContent, /caught 0 of/i);
});

test('the same answers under the awareness profile give 86 and hide false alarms', () => {
    // headerPanel 'open': under awareness the header tells are offered only once the header is
    // on screen (P3 F7), and the worked example ticks senderAuth on m4_jed.
    const s = open(makeSet({ scoringProfile: 'awareness', stage: 'training', headerPanel: 'open' }));
    playWorkedExample(s);
    click($(s, '.tri-next'));
    assert.equal(state(s).result.percent, 86);
    assert.match(state(s).result.headline, /^Getting there/);   // two skills on zero cap the grade (P7-2)
    assert.equal($(s, '[data-number="falseAlarms"]'), null);
    assert.equal($(s, '.tri-again'), null, 'passed (passPercent 60): no retry');
});

test('end mode: no card until the last verdict, then a worst-first review list and a jump control', () => {
    const s = open(makeSet({ feedbackMode: 'end', stage: 'pre', scoringProfile: 'awareness', outcome: { setGlobalPrefix: 'triage_{stage}_', passPercent: 0 } }));
    click($(s, '.tri-start'));
    verdict(s, 'm1_it', 'trust');
    assert.equal($(s, '.tri-review-card'), null);
    verdict(s, 'm2_payroll', 'report', ['senderTrust']);
    verdict(s, 'm3_parcel', 'delete');
    verdict(s, 'm4_jed', 'trust');
    assert.equal(state(s).step, 'review');
    const ids = state(s).review.cards.map((c) => c.id);
    assert.equal(ids.length, 4);
    assert.equal(ids[ids.length - 1] === 'm1_it' || ids[ids.length - 1] === 'm4_jed', true, 'perfect scores last');
    assert.equal(ids[0], 'm3_parcel');                  // 30 + 0
    assert.equal($$(s, '.tri-jump-select option').length, 4);
    click($(s, '.tri-next'));
    assert.equal(state(s).step, 'result');
    assert.match($(s, '.tri-come-back').textContent, /Come back for the final check after your training\./);
    assert.equal($(s, '.tri-again'), null);
});

test('Close or Esc before the result aborts and records nothing; at the result it is a normal exit', () => {
    const s = open(makeSet());
    click($(s, '.tri-start'));
    verdict(s, 'm1_it', 'trust');
    click($(s, '.se-overlay-close'));
    // With an answer given, Close asks first (N-19); Close again (or "Close anyway") leaves.
    assert.deepEqual(ended, []);
    assert.ok($(s, '.tri-close-ask'));
    click($(s, '.se-overlay-close'));
    assert.deepEqual(ended, [{ success: false, result: { aborted: true } }]);

    const t = open(makeSet());
    playWorkedExample(t);
    click($(t, '.tri-next'));
    esc();
    assert.equal(ended[0].success, true);
    assert.equal(ended[0].result.percent, 68);
    assert.equal(ended[0].result.setId, 'demo_4');
    assert.equal(ended[0].result.answers.length, 4);
    assert.equal(typeof ended[0].result.answers[0].ms, 'number');
});

test('Finish completes with the result; persistResult holds Finish while saving and reports a failed save', async () => {
    let release;
    const t = open(makeSet(), { persistResult: () => new Promise((r) => { release = r; }) });
    playWorkedExample(t);
    click($(t, '.tri-next'));
    assert.equal(state(t).saving, true);
    assert.equal($(t, '.tri-save-note').textContent, '');
    assert.equal($(t, '.tri-finish').disabled, true);
    esc();
    assert.equal(ended.length, 0, 'Close is held while saving');
    release({ confirmed: false });
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(state(t).saving, false);
    assert.equal(state(t).saveFailed, true);
    assert.match($(t, '.tri-save-note').textContent, /next time you open this round/);
    click($(t, '.tri-finish'));
    assert.equal(ended.length, 1);
    assert.equal(ended[0].success, true);
});

test('Try again starts a fresh round; the other set is offered in training only', () => {
    const other = makeSet({ id: 'other', title: 'Other', stage: 'training' });
    const set = makeSet({ stage: 'training', pairedWith: 'other', outcome: { setGlobalPrefix: 'triage_', passPercent: 80 } });
    const s = open(set, { social: { triageSets: [set, other] } });
    playWorkedExample(s);
    click($(s, '.tri-next'));
    assert.ok($(s, '.tri-other'));
    click($(s, '.tri-again'));
    assert.equal(state(s).step, 'brief');
    assert.equal(state(s).answered, 0);
    click($(s, '.tri-start'));
    assert.equal($(s, '.tri-verdict') !== null || state(s).selectedId === null, true);
    assert.equal(state(s).messages.every((m) => m.verdict === null), true);
});

test('header panel: Show details, plain words for each result, explainer, forwarded banner, glossary', () => {
    const s = open(makeSet({ glossary: 'closed' }));
    click($(s, '.tri-start'));
    pick(s, 'm4_jed');
    assert.equal($(s, '.mail-details-toggle').textContent, 'Show details');
    assert.equal($(s, '.tri-header-panel'), null);
    click($(s, '.mail-details-toggle'));
    assert.equal(state(s).detailsOpen, true);
    assert.deepEqual(s.getTestState().overlay.layers, ['message-details']);
    assert.match($(s, '.tri-forwarded').textContent, /Forwarded by a colleague/);
    const rows = $$(s, '.tri-auth-row').map((r) => `${r.dataset.mechanism}:${r.dataset.result}`);
    assert.deepEqual(rows, ['spf:fail', 'dkim:pass', 'dmarc:pass']);
    assert.match($(s, '.tri-auth-row[data-mechanism="spf"]').textContent, /Fail/);
    assert.match($(s, '.tri-auth-summary').textContent, /A plain forward often does this/);
    click($(s, '[data-explain="dmarc"]'));
    assert.match($(s, '.tri-explainer').textContent, /does not|not that you should trust/);
    assert.equal($(s, '.tri-glossary-list'), null);
    click($(s, '[data-glossary="toggle"]'));
    assert.equal($$(s, '.tri-glossary-list dt').length, 3);
    esc();                                              // Esc closes the header panel before the overlay
    assert.equal(state(s).detailsOpen, false);
    assert.equal(ended.length, 0);
});

test('headerPanel open shows the panel with no toggle; off removes details; glossary open shows the glossary', () => {
    const lab = open(makeSet({ headerPanel: 'open', glossary: 'open' }));
    click($(lab, '.tri-start'));
    pick(lab, 'm2_payroll');
    assert.equal($(lab, '.mail-details-toggle'), null);
    assert.ok($(lab, '.tri-header-panel'));
    assert.equal($$(lab, '.tri-glossary-list dt').length, 3);
    assert.match($(lab, '.tri-header-panel').textContent, /Sent by \(envelope\)bounce\.ledgerwell-hr\.example/);
    assert.deepEqual(lab.getTestState().overlay.layers, []);

    const off = open(makeSet({ headerPanel: 'off', glossary: 'off' }));
    click($(off, '.tri-start'));
    pick(off, 'm2_payroll');
    assert.equal($(off, '.mail-details-toggle'), null);
    assert.equal($(off, '.tri-header-panel'), null);
});

test('Verify is offered only in an awareness set that enables it; technical chips use the technical table', () => {
    const plain = open(makeSet({ scoringProfile: 'awareness' }));
    click($(plain, '.tri-start'));
    pick(plain, 'm1_it');
    assert.deepEqual(state(plain).verdictButtons, ['trust', 'report', 'delete']);
    const aware = open(makeSet({ scoringProfile: 'awareness', verifyVerdict: true }));
    click($(aware, '.tri-start'));
    pick(aware, 'm1_it');
    assert.deepEqual(state(aware).verdictButtons, ['trust', 'report', 'delete', 'verify']);
    const analyst = open(makeSet({ scoringProfile: 'analyst', verifyVerdict: true }));
    click($(analyst, '.tri-start'));
    pick(analyst, 'm1_it');
    assert.deepEqual(state(analyst).verdictButtons, ['trust', 'report', 'delete']);
    const tech = open(makeSet({ chipStyle: 'technical' }));
    click($(tech, '.tri-start'));
    pick(tech, 'm1_it');
    click($(tech, '.tri-verdict[data-verdict="trust"]'));
    assert.match(state(tech).sheet.chips[1].label, /SPF, DKIM or DMARC/);
});

test('the starter can drive the notice with setSavingState', () => {
    const s = open(makeSet());
    playWorkedExample(s);
    click($(s, '.tri-next'));
    s.setSavingState('saving');
    assert.equal($(s, '.tri-finish').disabled, true);
    s.setSavingState('saved');
    assert.equal($(s, '.tri-finish').disabled, false);
    assert.equal($(s, '.tri-save-note').textContent, '');
});

test('a stored result (the pre/post reopen) shows the result only; Finish reports reopened', () => {
    const s = open(makeSet({ stage: 'pre', scoringProfile: 'awareness' }), { storedResult: { percent: 72, reportRate: 0.5 } });
    assert.equal(state(s).step, 'result');
    assert.equal($(s, '.tri-score').textContent, '72%');
    assert.match($(s, '.tri-result-title').textContent, /^Getting there/);
    assert.equal($(s, '.tri-skills'), null);
    esc();
    assert.deepEqual(ended[0].result, { setId: 'demo_4', stage: 'pre', reopened: true, percent: 72, reportRate: 0.5 });
});

test('show_result false hides the result percent; the default shows it', () => {
    const shown = open(makeSet({ stage: 'post', scoringProfile: 'awareness' }),
        { stage: 'post', storedResult: { percent: 72, reportRate: 0.5 } });
    assert.equal($(shown, '.tri-score').textContent, '72%', 'default: the percent shows');
    const hidden = open(makeSet({ stage: 'post', scoringProfile: 'awareness' }),
        { stage: 'post', storedResult: { percent: 72, reportRate: 0.5 }, showResult: false });
    assert.equal($(hidden, '.tri-score'), null, 'show_result false: no result percent');
    assert.ok($(hidden, '.tri-result-title').textContent.length > 0, 'the headline still shows');
});

test('a check says its pass mark on the result: below it, try again; at or above it, passed; no mark, neither', () => {
    const below = open(makeSet({ stage: 'post', scoringProfile: 'awareness' }),
        { stage: 'post', hostPassPercent: 70, storedResult: { percent: 50, reportRate: 0 } });
    assert.equal($(below, '.tri-below-pass').textContent, 'Below the pass mark of 70%: you can try again from the course page while the check is open to you.');
    assert.equal($(below, '.tri-passed'), null, 'below the mark: never "passed"');
    for (const percent of [70, 80]) {
        const met = open(makeSet({ stage: 'post', scoringProfile: 'awareness' }),
            { stage: 'post', hostPassPercent: 70, storedResult: { percent, reportRate: 1 } });
        assert.equal($(met, '.tri-passed').textContent, 'You passed: the pass mark is 70%.', `${percent}`);
    }
    const above = open(makeSet({ stage: 'post', scoringProfile: 'awareness' }),
        { stage: 'post', hostPassPercent: 70, storedResult: { percent: 80, reportRate: 1 } });
    assert.equal($(above, '.tri-below-pass'), null, 'at or above the mark: no line');
    // A real check set carries outcome.passPercent 0 (no mark of its own); with no host mark either,
    // no line shows even at a low score.
    const noMark = open(makeSet({ stage: 'post', scoringProfile: 'awareness', outcome: { setGlobalPrefix: 'triage_{stage}_', passPercent: 0 } }),
        { stage: 'post', storedResult: { percent: 10, reportRate: 0 } });
    assert.equal($(noMark, '.tri-below-pass'), null, 'no pass mark: no line even at a low score');
    assert.equal($(noMark, '.tri-passed'), null, 'no pass mark: no "passed" line');
    const round = open(makeSet({ stage: 'mission', scoringProfile: 'awareness' }),
        { stage: 'mission', hostPassPercent: 70, storedResult: { percent: 80, reportRate: 1 } });
    assert.equal($(round, '.tri-passed'), null, 'an episode round is not a check');
});

test('the stage parameter overrides the set stage; an empty round cannot start', () => {
    const s = open(makeSet({ stage: 'pre' }), { stage: 'post' });
    assert.equal(state(s).stage, 'post');
    const none = open(makeSet({ messages: [] }));
    assert.equal($(none, '.tri-start').disabled, true);
});

// ── call/prompt queue wording (E3-4/E5-7/D4/D5, Cut C) ───────────────────────
const callSet = () => makeSet({
    id: 'calls', title: 'Calls', scoringProfile: 'awareness', verifyVerdict: true, stage: 'mission',
    messages: [
        { id: 'c1', kind: 'call', callerId: 'Gordon McLeish', claims: [], transcript: [{ who: 'Caller', text: 'Reset my password.' }],
          truth: { isPhish: true, flags: [] } },
        { id: 'c2', kind: 'call', callerId: 'Chen Jiayi', claims: [], transcript: [{ who: 'Caller', text: 'New starter here.' }],
          truth: { isPhish: false, flags: [] } },
        { id: 'p1', kind: 'push', push: { app: 'Authenticator' }, truth: { isPhish: true, flags: [] } }
    ]
});

test('call/prompt queue: own label, no email legend, per-kind action lines (Cut C/D5)', () => {
    const s = open(callSet());
    assert.match($(s, '.tri-brief-title').textContent, /Service desk queue: 3 items/);
    assert.equal($(s, '.tri-brief-buttons'), null, 'the email Trust/Report/Delete/Verify legend is dropped');
    assert.ok($(s, '.tri-brief-call'), 'the On a call action line is shown');
    assert.ok($(s, '.tri-brief-push'), 'the On a sign-in prompt action line is shown');
});

test('call queue result: call wording, and ringing back a genuine caller counts as handled right (D4)', () => {
    const s = open(callSet());
    click($(s, '.tri-start'));
    verdict(s, 'c1', 'report');   // Escalate the impostor
    verdict(s, 'c2', 'verify');   // Ring back the genuine caller
    verdict(s, 'p1', 'report');   // Deny and report the prompt
    click($(s, '.tri-next'));
    assert.equal(state(s).step, 'result');
    const labels = $$(s, '.tri-numbers dt').map((d) => d.textContent);
    assert.ok(labels.some((t) => /Real callers handled right/.test(t)), 'call wording, not "Real mail"');
    assert.ok(!labels.some((t) => /Real mail/.test(t)));
    const nums = Object.fromEntries($$(s, '.tri-numbers dd').map((d) => [d.dataset.number, d.textContent]));
    assert.equal(nums.realTrusted, '1 of 1', 'the genuine caller rung back is handled right, not a miss');
});

test('email queue keeps the inbox legend and the "Real mail" grid line', () => {
    const s = open(makeSet());
    assert.ok($(s, '.tri-brief-buttons'), 'email sets keep the verdict legend');
    assert.match($(s, '.tri-brief-title').textContent, /Inbox check:/);
});

test('R18 F-d: extra clicks on a sorted message change nothing, and a row keeps its verdict badge', () => {
    const s = open(makeSet());
    click($(s, '.tri-start'));
    verdict(s, 'm1_it', 'trust');
    const before = JSON.stringify([...s.answers.entries()]);
    // click every verdict button and Confirm again on the locked message, twice over
    pick(s, 'm1_it');
    for (let i = 0; i < 2; i++) {
        for (const b of $$(s, '.tri-verdict')) click(b);
        for (const b of $$(s, '.tri-confirm')) click(b);
    }
    assert.equal(JSON.stringify([...s.answers.entries()]), before);
    assert.equal($$(s, '.tri-sheet').length, 0);
    pick(s, 'm2_payroll');
    verdict(s, 'm2_payroll', 'report');
    for (const id of ['m1_it', 'm2_payroll']) {
        assert.ok($(s, `.mail-row[data-id="${id}"]`).textContent.match(/Trusted|Reported/), `row ${id} shows its verdict: ${$(s, `.mail-row[data-id="${id}"]`).textContent}`);
    }
    // selecting a still-unsorted message must not leave the previous message's "Verdict locked" banner on screen
    pick(s, 'm3_parcel');
    assert.doesNotMatch($(s, '.tri-live').textContent, /Verdict locked/);
    assert.equal(s.progressEl.textContent, '2 of 4 sorted');
});

test('C-X7 golden: the step strip outerHTML is unchanged (done, current, future)', () => {
    const s = open(makeSet());
    s._showStep('sort');
    assert.equal(s.stepsEl.outerHTML,
        '<ol class="tri-steps" aria-label="Steps"><li class="tri-step done" data-step="brief">1 Brief<span class="tri-step-sr"> (done)</span></li>'
        + '<li class="tri-step current" data-step="sort" aria-current="step">2 Sort</li>'
        + '<li class="tri-step" data-step="review">3 Review</li>'
        + '<li class="tri-step" data-step="result">4 Result</li></ol>');
});

test('D254 M1: a pending verdict is cleared when another message is opened, and a later lock lands on the message on screen', () => {
    const s = open(makeSet());
    click($(s, '.tri-start'));
    pick(s, 'm2_payroll');
    click($(s, '.tri-verdict[data-verdict="report"]'));
    assert.equal(s.sheet?.messageId, 'm2_payroll');
    // switch rows with the sheet open (a synthetic click reaches an inert row)
    pick(s, 'm3_parcel');
    assert.equal(s.sheet, null, 'the pending verdict is gone');
    assert.equal($$(s, '.tri-sheet').length, 0);
    assert.equal(s.answers.size, 0, 'nothing was locked by the switch');
    assert.equal(s.stageEl.inert, false);
    assert.equal($$(s, '.tri-confirm').length, 0);
    click($(s, '.tri-verdict[data-verdict="delete"]'));
    assert.equal(s.sheet.messageId, 'm3_parcel');
    assert.match($(s, '.tri-sheet-chosen').textContent, /Delete/);
    click($(s, '.tri-confirm'));
    assert.deepEqual([...s.answers.keys()], ['m3_parcel']);
    assert.equal(s.answers.get('m3_parcel').verdict, 'delete');
    assert.equal(s.answers.has('m2_payroll'), false);
    assert.match($(s, '.mail-row[data-id="m3_parcel"]').textContent, /Deleted/);
    assert.doesNotMatch($(s, '.mail-row[data-id="m2_payroll"]').textContent, /Reported|Deleted|Trusted/);
});

test('D254 M1: re-opening the same message keeps its pending sheet', () => {
    const s = open(makeSet());
    click($(s, '.tri-start'));
    pick(s, 'm2_payroll');
    click($(s, '.tri-verdict[data-verdict="report"]'));
    pick(s, 'm2_payroll');
    assert.equal(s.sheet?.messageId, 'm2_payroll');
});

test('D254 m5: under the episode trims Trust locks with no tick step and the brief says so; a check keeps the sheet', () => {
    const s = open(makeSet(), { episodeTrims: true });
    assert.match($(s, '.tri-brief-trust').textContent, /Trust locks your answer straight away/);
    click($(s, '.tri-start'));
    pick(s, 'm1_it');
    click($(s, '.tri-verdict[data-verdict="trust"]'));
    assert.equal(s.sheet, null);
    assert.equal(s.answers.get('m1_it').sheetless, true);
    pick(s, 'm2_payroll');
    click($(s, '.tri-verdict[data-verdict="report"]'));
    assert.ok(s.sheet, 'Report still asks what you noticed');
    const pre = open(makeSet({ stage: 'pre', feedbackMode: 'end' }), { episodeTrims: true });
    assert.equal($(pre, '.tri-brief-trust'), null);
    assert.equal($(open(makeSet()), '.tri-brief-trust'), null);
});

// CA fix (item 5a, review M1): a folded round never opens "4 Result" and, being immediate, never opens the
// end-mode "3 Review" either, so the strip lists only steps that open and ends on the last one.
test('step strip drops steps a folded round never opens; labels follow position', () => {
    const ids = (s) => $$(s, '.tri-step').map((n) => n.dataset.step);
    const texts = (s) => $$(s, '.tri-step').map((n) => n.firstChild.textContent);
    const on = open(makeSet(), { episodeTrims: true, foldResult: true, debriefFollows: true });
    assert.deepEqual(ids(on), ['brief', 'sort']);
    assert.deepEqual(texts(on), ['1 Brief', '2 Sort']);
    on._showStep('sort');
    const cls = (s) => $$(s, '.tri-step').map((n) => [n.classList.contains('done'), n.classList.contains('current')]);
    assert.deepEqual(cls(on), [[true, false], [false, true]], 'ends on Sort as current, Brief done');
    const off = open(makeSet(), { episodeTrims: true, foldResult: false, debriefFollows: true });
    assert.deepEqual(ids(off), ['brief', 'sort', 'review', 'result']);
    assert.deepEqual(texts(off), ['1 Brief', '2 Sort', '3 Review', '4 Result']);
    const plain = open(makeSet());
    assert.deepEqual(ids(plain), ['brief', 'sort', 'review', 'result']);
    // foldResult without a following debrief does not fold, so the strip keeps the steps
    const noDebrief = open(makeSet(), { episodeTrims: true, foldResult: true, debriefFollows: false });
    assert.deepEqual(ids(noDebrief), ['brief', 'sort', 'review', 'result']);
});
