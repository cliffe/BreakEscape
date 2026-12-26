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
window.gameScenario = { social: { awareness: { checkedFirstWording: true } } };

const root = new URL('../../', import.meta.url);
const js = 'public/break_escape/js/minigames/';
const { renderDebrief, teamLine } = await import(new URL(`${js}episode-runner/debrief-view.js`, root));
const { scoreTriage, caughtHow, rangGivenCount, genuineFeedback, genuineFeedbackText } = await import(new URL(`${js}inbox-triage/triage-scoring.js`, root));
const { kindVerdictLine } = await import(new URL(`${js}inbox-triage/triage-kinds.js`, root));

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
        assert.match(out.line, /^On one call, the first number you rang was the caller's own\. The caller picked that number\. Start with the directory entry, because you choose that one\.$/);
        assert.equal(out.allRight, false);
    }
});

test('two calls are counted, and an episode can word the line itself', () => {
    assert.match(show(ans(['caller_number'], ['caller_number'])).line, /^On 2 calls, the first number you rang/);
    assert.equal(show(ans(['caller_number'], ['directory']), { rangGivenFirst: 'Own words.' }).line, 'Own words.');
});

test('a refused call is not counted: there the ring only shows what a check would have found', () => {
    assert.equal(rangGivenCount(ans(['caller_number'], ['directory'], 'delete'), set.messages), 0);
});

test('the marks do not depend on which number was dialled', () => {
    const marks = (a) => scoreTriage({ messages: set.messages, answers: a });
    const strip = (r) => JSON.parse(JSON.stringify(r, (k, v) => (k === 'rang' ? undefined : v)));
    assert.equal(marks(ans(['directory'], ['directory'])).perMessage.length, 2);
    assert.deepEqual(strip(marks(ans(['caller_number'], ['directory']))), strip(marks(ans(['directory'], ['directory']))));
});

// The summary and the team line, from a real score. `items` is [id, isPhish, verdict, rang].
function panel(items, trims = true) {
    const messages = items.map(([id, isPhish]) => ({ ...call('e3_call_gordon_impostor', isPhish), id }));
    const answers = items.map(([id, , verdict, rang]) => ({ id, verdict, flags: [], ...(rang ? { rang } : {}) }));
    const result = { ...scoreTriage({ messages, answers }), answers };
    const box = document.createElement('div');
    const view = renderDebrief(box, { result, set: { ...set, messages }, episodeTrims: trims, teamSize: 40 });
    return { summary: box.querySelector('.aw-summary').textContent, team: box.querySelector('.aw-team')?.textContent ?? null, state: view.getState() };
}
const wrong = ['caller_number', 'directory'];

test("only check was to the caller's own number: rung back, and no credit for a check", () => {
    for (const trims of [true, false]) {
        const p = panel([['a', true, 'verify', wrong]], trims);
        assert.match(p.summary, /1 of 1 \(1 rung back\)/);
        assert.equal(p.team, 'For one phish, the first number you rang was the one it gave you, so that ring was not a separate check. Reporting it warns IT and helps protect the 40 people on your team.');
        assert.equal(p.state.teamProtected, 1, 'the recorded total is the same');
    }
});

test("one sound check and one to the caller's number: the sound one keeps its credit", () => {
    const p = panel([['a', true, 'verify', wrong], ['b', true, 'verify', ['directory']]]);
    assert.match(p.summary, /2 of 2 \(1 checked first, 1 rung back\)/);
    assert.match(p.team, /^You checked one phish before acting on it this round, so it did not catch you out\./);
});

test('one reported and one rung on the caller\'s number: the report keeps its credit', () => {
    const p = panel([['a', true, 'verify', wrong], ['b', true, 'report']]);
    assert.match(p.summary, /2 of 2 \(1 reported, 1 rung back\)/);
    assert.equal(p.team, 'You reported one phish this round, which warns IT and helps protect the 40 people on your team.');
});

test('a ring on the number on file reads as it did before', () => {
    const p = panel([['a', true, 'verify', ['directory']], ['b', true, 'report']]);
    assert.match(p.summary, /\(1 reported, 1 checked first\)/);
    assert.match(p.team, /and you checked one more before acting\.$/);
});

test("a genuine caller's own number does not touch the phish lines", () => {
    const p = panel([['a', false, 'verify', wrong], ['b', true, 'verify', ['directory']]]);
    assert.match(p.summary, /1 of 1 \(1 checked first\)/);
    assert.match(p.team, /^You checked one phish/);
});

test('helpers without the new argument are unchanged', () => {
    const r = { phishTotal: 1, phishCaught: 1, reportCount: 0, phishVerified: 1 };
    assert.deepEqual(caughtHow(r, null, null, true), ['1 checked first']);
    assert.match(teamLine(1, 40, null, true, { reported: 0, checked: 1 }), /did not catch you out/);
});

test('the genuine-caller line gives credit only for a ring on the number on file', () => {
    const real = (...rangs) => {
        const messages = rangs.map((_, i) => ({ ...call('e3_call_gordon_real', false), id: `r${i}`, from: { name: `Caller ${i}` } }));
        const answers = rangs.map((rang, i) => ({ id: `r${i}`, verdict: 'verify', flags: [], rang }));
        const fb = genuineFeedback({ messages, answers, titleOf: (m) => m.from.name });
        return { fb, text: genuineFeedbackText(fb, { detail: true, checkedFirst: true }) };
    };
    const mixed = real(wrong, ['directory']);
    assert.equal(mixed.fb.checked.length, 2, 'the count is the same');
    assert.match(mixed.text.trusted, /^You checked this real one first, which is also a right answer: .Caller 1.\.$/);
    assert.equal(real(wrong).text?.trusted || '', '');
    assert.match(real(['directory'], ['directory']).text.trusted, /^You checked the real ones first/);
});

test('a debrief with only that ring on a genuine call has no empty line', () => {
    const messages = [call('e3_call_gordon_real', false)];
    const answers = [{ id: 'e3_call_gordon_real', verdict: 'verify', flags: [], rang: wrong }];
    const box = document.createElement('div');
    renderDebrief(box, { result: { ...scoreTriage({ messages, answers }), answers }, set: { ...set, messages } });
    assert.doesNotMatch(box.textContent, /just as right|also a right answer/);
    for (const p of box.querySelectorAll('.aw-genuine, .aw-genuine p')) assert.ok(p.textContent.trim());
});

test("the call card does not praise a ring to the caller's own number", () => {
    for (const isPhish of [true, false]) {
        const line = kindVerdictLine('call', isPhish, 'verify', true);
        assert.match(line, /the first number you rang was the caller's own\. Start with the directory entry, because you choose that number\.$/);
        assert.doesNotMatch(line, /Right call|confirmed it/);
    }
    assert.match(kindVerdictLine('call', true, 'verify'), /^Right call: ringing back on a number you already hold/);
    assert.match(kindVerdictLine('call', true, 'report', true), /^Right call: escalated/);
    const messages = [{ ...call('e3_call_gordon_impostor', true), truth: { isPhish: true, flags: ['urgency'], whyFine: {} } }];
    const card = (rang) => {
        const answers = [{ id: messages[0].id, verdict: 'verify', flags: [], rang }];
        const box = document.createElement('div');
        renderDebrief(box, { result: { ...scoreTriage({ messages, answers }), answers }, set: { ...set, messages } });
        return box.textContent;
    };
    assert.match(card(wrong), /Ringing back was the right idea, but/);
    assert.match(card(['directory']), /Right call: ringing back on a number you already hold/);
});

test('a set template never counts the ring as a check, and two rings read as two', () => {
    const t = 'You reported or checked {n} of them.';
    assert.equal(teamLine(2, 40, t, true, { rungGiven: 1 }), 'You reported or checked 1 of them.');
    assert.match(teamLine(1, 40, t, true, { rungGiven: 1 }), /was not a separate check|were not separate checks/);
    assert.match(teamLine(2, null, null, true, { reported: 0, checked: 2, rungGiven: 2 }), /^For 2 phish, .* protect the rest of your team\.$/);
    assert.match(teamLine(2, 40, null, true, { rungGiven: 1 }), /^You reported or checked one phish this round\./);
});
