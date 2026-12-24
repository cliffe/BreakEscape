// The awareness debrief after a ring-back to the number the caller gave (ca03): it says so, and
// drops "Nothing to pick over here". Wording only; the marks and counts are the same either way.
// Uses ca03's own call block, so a change to its option ids or onFile values shows up here.
// Run with: node test/js/ca03-debrief-rang-given.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };

const root = new URL('../../', import.meta.url);
const js = 'public/break_escape/js/minigames/';
const { renderDebrief, rangGivenCount } = await import(new URL(`${js}episode-runner/debrief-view.js`, root));
const { scoreTriage } = await import(new URL(`${js}inbox-triage/triage-scoring.js`, root));

const src = JSON.parse(readFileSync(new URL('planning_notes/phishing_and_social_engineering/awareness/e3/defend.json', root), 'utf8'));
const blocks = {};
(function walk(o) {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return undefined;
    if (o.callback?.options && typeof o.id === 'string') blocks[o.id] = o.callback;
    return Object.values(o).forEach(walk);
})(src);

const call = (id, isPhish) => ({ id, kind: 'call', callerId: id, time: '09:20', callback: blocks[id],
    transcript: [{ who: 'Caller', text: 'Reset it, please.' }], truth: { isPhish, flags: [], whyFine: { default: 'Genuine.' } } });
const set = { id: 'desk', title: 'Desk', scoringProfile: 'awareness', verifyVerdict: true,
    messages: [call('e3_call_gordon_impostor', true), call('e3_call_gordon_real', false)] };
const ans = (first, second, verdict = 'verify') => [
    { id: 'e3_call_gordon_impostor', verdict, flags: [], rang: first },
    { id: 'e3_call_gordon_real', verdict: 'verify', flags: [], rang: second }
];
function show(answers, strings) {
    const box = document.createElement('div');
    renderDebrief(box, { result: { percent: 100, phishTotal: 1, phishCaught: 1, phishVerified: 1, answers }, set, strings });
    return { line: box.querySelector('.aw-rang-given')?.textContent ?? null, allRight: !!box.querySelector('.aw-all-right') };
}

test('ca03 carries both call blocks this reads', () => {
    for (const id of ['e3_call_gordon_impostor', 'e3_call_gordon_real']) {
        assert.equal(blocks[id].options.find((o) => o.id === 'caller_number').onFile, false);
        assert.equal(blocks[id].options.find((o) => o.id === 'directory').onFile, true);
    }
});

test('the number on file first: no line, and the clean-round line stays', () => {
    assert.deepEqual(show(ans(['directory'], ['directory'])), { line: null, allRight: true });
    assert.deepEqual(show(ans(undefined, [])), { line: null, allRight: true });
});

test("the caller's number first: says so, even when the number on file was rung next", () => {
    for (const rang of [['caller_number'], ['caller_number', 'directory']]) {
        const out = show(ans(rang, ['directory']));
        assert.match(out.line, /^On one call, the first number you rang was the one the caller gave you\./);
        assert.equal(out.allRight, false);
    }
});

test('two calls are counted, and an episode can word the line itself', () => {
    assert.match(show(ans(['caller_number'], ['caller_number'])).line, /^On 2 calls, the first number you rang/);
    assert.equal(show(ans(['caller_number'], ['directory']), { rangGivenFirst: 'Own words.' }).line, 'Own words.');
});

test('a refused call is not counted: there the ring only shows what a check would have found', () => {
    assert.equal(rangGivenCount(ans(['caller_number'], ['directory'], 'delete'), set), 0);
});

test('the marks do not depend on which number was dialled', () => {
    const marks = (a) => scoreTriage({ messages: set.messages, answers: a });
    const strip = (r) => JSON.parse(JSON.stringify(r, (k, v) => (k === 'rang' ? undefined : v)));
    assert.equal(marks(ans(['directory'], ['directory'])).perMessage.length, 2);
    assert.deepEqual(strip(marks(ans(['caller_number'], ['directory']))), strip(marks(ans(['directory'], ['directory']))));
});
