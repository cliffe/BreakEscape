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
