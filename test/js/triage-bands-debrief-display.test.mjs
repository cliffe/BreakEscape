// Marks engine display under scoring.choiceBands (the switch), episode debrief side: each card's
// line says what its band says. Without the switch every card reads as before.
// Run with: node test/js/triage-bands-debrief-display.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };

const root = new URL('../../', import.meta.url);
const js = 'public/break_escape/js/minigames/';
const { renderDebrief } = await import(new URL(`${js}episode-runner/debrief-view.js`, root));
const { scoreTriage } = await import(new URL(`${js}inbox-triage/triage-scoring.js`, root));

const ON = { choiceBands: true, falseClaimsCost: true };
const resetMail = () => ({
    id: 'e_reset', from: { name: 'Service desk', address: 'desk@quayholt.example' }, subject: 'Your password was changed',
    truth: { isPhish: true, flags: [], verdictPoints: { delete: 0 }, ifTrusted: 'Whoever changed it is still in your account.' }
});
const plainPhish = () => ({
    id: 'e_plain', from: { name: 'IT', address: 'it@quayh0lt.example' }, subject: 'Reset now',
    truth: { isPhish: true, flags: [], ifTrusted: 'They get your password.' }
});

/** Render the debrief for these messages and answers; per-answer scores come from the real scorer. */
function show(messages, answers, scoring = null, labels = undefined) {
    const set = { id: 'bd', title: 'Bands', scoringProfile: 'awareness', verifyVerdict: true, messages, ...(scoring ? { scoring } : {}), ...(labels ? { labels } : {}) };
    const r = scoreTriage({ messages, answers, profile: 'awareness', scoring });
    const scored = answers.map((a) => ({ ...a, score: r.perMessage.find((p) => p.id === a.id).score, isPhish: messages.find((m) => m.id === a.id).truth.isPhish }));
    const box = document.createElement('div');
    renderDebrief(box, { result: { percent: r.percent, answers: scored }, set });
    const card = (id) => [...box.querySelectorAll('.aw-card')].find((c) => c.dataset.messageId === id) || null;
    return { box, card, line: (id) => card(id)?.querySelector('.aw-card-verdict')?.textContent ?? null,
        after: (id) => card(id)?.querySelector('.aw-if-trusted')?.textContent ?? null };
}

test('item 3: under the switch a rule-8 Delete leads with "Deleting it doesn\'t stop this"; a Safe Delete does not', () => {
    const out = show([resetMail(), plainPhish()], [{ id: 'e_reset', verdict: 'delete', flags: [] }, { id: 'e_plain', verdict: 'delete', flags: [] }], ON);
    assert.equal(out.after('e_reset'), "Deleting it doesn't stop this: Whoever changed it is still in your account.");
    assert.equal(out.after('e_plain'), 'What this one was after: They get your password.');
});

test('item 3: without the switch the rule-8 Delete keeps "What this one was after"', () => {
    const out = show([resetMail()], [{ id: 'e_reset', verdict: 'delete', flags: [] }]);
    assert.equal(out.after('e_reset'), 'What this one was after: Whoever changed it is still in your account.');
});

const real = (id, extra = {}) => ({ id, from: { name: 'Sam', address: 'sam@quayholt.example' }, subject: `Real ${id}`,
    truth: { isPhish: false, flags: [], whyFine: { default: 'It is fine.' }, ...extra } });
const ladder = () => ({
    id: 'c_ladder', kind: 'choice', subject: 'Pick the strongest sign-in',
    choice: { prompt: 'Pick one.', options: [
        { id: 'passkey', label: 'A passkey', verdict: 'report' },
        { id: 'app', label: 'The authenticator app', verdict: 'trust' },
        { id: 'sms', label: 'A text code', verdict: 'delete' }
    ] },
    truth: { isPhish: true, flags: [], correct: 'report', verdictPoints: { trust: 40, delete: 0 }, ifTrusted: 'A text code can be relayed.' }
});
const callback = { ringMs: 1, options: [
    { id: 'onfile', label: 'Directory', number: 'ext 1', source: 'Directory', onFile: true, answer: { speaker: 'x', text: 'Yes.' } },
    { id: 'given', label: 'Caller', number: '07700 900222', source: 'Caller', onFile: false, answer: { speaker: 'y', text: 'Yes.' } }
] };
const impostor = () => ({ id: 'call_imp', kind: 'call', callerId: 'Gordon', callback, transcript: [{ who: 'Caller', text: 'Reset it.' }],
    truth: { isPhish: true, flags: [], ifTrusted: 'He gets the reset.' } });

test('item 4: a Safe choice reads "Safe, but not the best choice here." and leaves out "What could go wrong"', () => {
    const out = show([ladder()], [{ id: 'c_ladder', verdict: 'trust', action: 'app', flags: [] }], ON);
    assert.equal(out.line('c_ladder'), 'You chose The authenticator app. Safe, but not the best choice here.');
    assert.match(out.card('c_ladder').querySelector('.aw-choice-better').textContent, /A passkey$/);
    assert.equal(out.after('c_ladder'), null);
    const off = show([ladder()], [{ id: 'c_ladder', verdict: 'trust', action: 'app', flags: [] }]);
    assert.equal(off.line('c_ladder'), 'You chose The authenticator app. Not the best choice here.');
    assert.equal(off.after('c_ladder'), 'What could go wrong: A text code can be relayed.');
    const zero = show([ladder()], [{ id: 'c_ladder', verdict: 'delete', action: 'sms', flags: [] }], ON);
    assert.equal(zero.line('c_ladder'), 'You chose A text code. Not the right choice here.');
});

test('item 4: a genuine Report at Safe says it was safe, and what scored more; labels.reportScoredLess still wins', () => {
    const msgs = [real('r1')];
    const a = [{ id: 'r1', verdict: 'report', flags: [] }];
    assert.equal(show(msgs, a, ON).line('r1'),
        "You chose Report. Reporting when you're unsure is safe, though it costs a colleague a little time to check. Here, answering it or checking first scored more.");
    assert.equal(show(msgs, a, ON, { reportScoredLess: 'Own words.' }).line('r1'), 'You chose Report. Own words.');
    // Off: a genuine report is full marks, so it has no card at all, as before.
    assert.equal(show(msgs, a).card('r1'), null);
});

test('item 4: a genuine Report the item scores at 60 reads Right under the switch', () => {
    const out = show([real('r1', { verdictPoints: { report: 60 } }), real('r2')],
        [{ id: 'r1', verdict: 'report', flags: ['x'] }, { id: 'r2', verdict: 'delete', flags: [] }], ON);
    assert.equal(out.line('r1'), 'You chose Report. Right call: reported. This one was real, and it still needed reporting.');
});

test('item 4: a genuine Delete reads "Not this time" under the switch; the old line without it', () => {
    const a = [{ id: 'r1', verdict: 'delete', flags: [] }];
    assert.equal(show([real('r1')], a, ON).line('r1'), 'You chose Delete. Not this time. That one was real, and deleting it can lose something you need.');
    assert.equal(show([real('r1')], a).line('r1'), 'You chose Delete. This one was real. Deleting real mail can lose it, and the work it needed waits.');
});

test('item 4: a rule-8 Delete with no line of its own is not called "Safe" under the switch', () => {
    const a = [{ id: 'e_reset', verdict: 'delete', flags: [] }];
    assert.equal(show([resetMail()], a, ON).line('e_reset'), 'You chose Delete. Not this time. This one shows something has already happened.');
    assert.match(show([resetMail()], a).line('e_reset'), /^You chose Delete\. Safe, but not reported\./);
});

test("item 4: a Ring back to the caller's own number first wins over labels.verdictFeedback under the switch only", () => {
    const labels = { verdictFeedback: { verify: { phish: 'Set line for a check.' } } };
    const a = [{ id: 'call_imp', verdict: 'verify', action: 'verify_callback', flags: [], rang: ['given', 'onfile'] }];
    assert.match(show([impostor()], a, ON, labels).line('call_imp'), /the first number you rang was the caller's own/);
    assert.equal(show([impostor()], a, null, labels).line('call_imp'), 'You chose Ring back. Set line for a check.');
});

test('M7: under the switch a Ring back to the caller\'s own number is not a right call: the no-blame line shows', () => {
    const answer = [{ id: 'call_imp', verdict: 'verify', action: 'verify_callback', flags: [], rang: ['given'] }];
    assert.ok(show([impostor()], answer, ON).box.querySelector('.aw-no-blame'));
    assert.equal(show([impostor()], answer).box.querySelector('.aw-no-blame'), null, 'off: as before');
});

test('the debrief score line says a fair tick is not counted here, and a plain wrong tick was not there', () => {
    const fair = { ...plainPhish(), truth: { isPhish: true, flags: ['senderTrust'], fairToNotice: { urgencyCalibrated: 'There is pressure here.' }, ifTrusted: 'They get your password.' } };
    const line = (flags) => show([fair], [{ id: 'e_plain', verdict: 'report', flags }], ON).card('e_plain').querySelector('.aw-card-score').textContent;
    const one = line(['senderTrust', 'urgencyCalibrated']);
    assert.match(one, /ticked 1 that isn[’']t counted here/, one);
    const wrong = line(['senderTrust', 'secrecy_or_bypass']);
    assert.doesNotMatch(wrong, /counted here/, wrong);
    assert.match(wrong, /ticked 1 that wasn[’']t there/, wrong);
});
