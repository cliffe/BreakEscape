// Slice C: social.awareness.checkedFirstWording (opt-in). On, "checked by another route" reads
// "checked first" and the debrief team line says what the player did and who it protected. Off (and
// the engine default), every string is the old one; test/js/ca-pinned-render-unchanged.test.mjs holds
// that for the pinned shells. Every combined awareness shell sets the flag, no twin or pinned shell does.
// Run with: node --test test/js/ca-checked-first-wording.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, cpSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-checked-first-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
cpSync(js, dir, { recursive: true });
test.after(() => rmSync(dir, { recursive: true, force: true }));

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
window.gameState = { globalVariables: {} };
const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { scoreTriage, caughtHow, genuineFeedback, genuineFeedbackText, checkedFirstWordingOf, checkedFirstWordingNow } = await mod('minigames/inbox-triage/triage-scoring.js');
const { buildTriageMessages } = await mod('minigames/inbox-triage/triage-messages.js');
const { renderDebrief, teamLine } = await mod('minigames/episode-runner/debrief-view.js');
const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');

const msgs = () => [
    { id: 'p1', from: { name: 'A', address: 'a@x.example' }, to: 'you@x.example', subject: 'Pay now', time: '09:00', body: 'Pay today.',
      truth: { isPhish: true, flags: ['urgencyCalibrated'], perFlagNote: { urgencyCalibrated: 'Today is the pressure' } } },
    { id: 'p2', from: { name: 'B', address: 'b@x.example' }, to: 'you@x.example', subject: 'Gift cards', time: '09:10', body: 'Buy gift cards.',
      truth: { isPhish: true, flags: ['urgencyCalibrated'], perFlagNote: { urgencyCalibrated: 'Secrecy' } } },
    { id: 'r1', from: { name: 'C', address: 'c@x.example' }, to: 'you@x.example', subject: 'Rota', time: '09:20', body: 'The rota.',
      truth: { isPhish: false, flags: [], whyFine: { default: 'Known sender.' } } },
    { id: 'r2', from: { name: 'D', address: 'd@x.example' }, to: 'you@x.example', subject: 'Lunch', time: '09:30', body: 'Lunch?',
      truth: { isPhish: false, flags: [], whyFine: { default: 'Known sender.' } } }
];
const makeSet = (over = {}) => ({ id: 'cf', title: 'cf', stage: 'mission', scoringProfile: 'awareness', feedbackMode: 'immediate',
    verifyVerdict: true, confirmPrompt: false, outcome: { setGlobalPrefix: 'cf_', passPercent: 60 }, messages: msgs(), ...over });
const ans = (o) => Object.entries(o).map(([id, verdict]) => ({ id, verdict, flags: [] }));
function resultFor(set, answers) {
    const { messages } = buildTriageMessages(set, { globals: {} });
    const s = scoreTriage({ messages, answers, profile: 'awareness', bands: set.bands, scoring: set.scoring || null });
    const { perMessage, ...rest } = s;
    return { messages, result: { ...rest, answers: perMessage.map((pm) => ({ id: pm.id, verdict: pm.verdict, flags: [], score: pm.score, isPhish: pm.isPhish === true })) } };
}
const setFlag = (v, config = undefined) => {
    window.gameScenario = v === undefined ? undefined : { social: { awareness: v } };
    window.breakEscapeConfig = config;
};
test.afterEach(() => setFlag(undefined));

test('checkedFirstWordingOf: true only for a literal true; the host page boolean wins', () => {
    assert.equal(checkedFirstWordingOf(undefined), false);
    assert.equal(checkedFirstWordingOf({}), false);
    assert.equal(checkedFirstWordingOf({ awareness: {} }), false);
    assert.equal(checkedFirstWordingOf({ awareness: { checkedFirstWording: 'true' } }), false);
    assert.equal(checkedFirstWordingOf({ awareness: { checkedFirstWording: true } }), true);
    assert.equal(checkedFirstWordingOf({ awareness: { checkedFirstWording: true } }, { awareness: { checkedFirstWording: false } }), false);
    assert.equal(checkedFirstWordingOf({ awareness: {} }, { awareness: { checkedFirstWording: true } }), true);
    setFlag({ checkedFirstWording: true });
    assert.equal(checkedFirstWordingNow(), true);
    setFlag({});
    assert.equal(checkedFirstWordingNow(), false);
});

test('teamLine: true wording, singular and plural, sized and unsized; the flag no longer changes it', () => {
    assert.equal(teamLine(1, 40), 'You reported or checked one phish this round. Reporting warns IT and helps protect the 40 people on your team.');
    assert.equal(teamLine(3, null), 'You reported or checked 3 phish this round. Reporting warns IT and helps protect the rest of your team.');
    assert.equal(teamLine(1, 40, null, true), 'You reported or checked one phish this round. Reporting warns IT and helps protect the 40 people on your team.');
    assert.equal(teamLine(3, 40, null, true), 'You reported or checked 3 phish this round. Reporting warns IT and helps protect the 40 people on your team.');
    assert.equal(teamLine(1, null, null, true), 'You reported or checked one phish this round. Reporting warns IT and helps protect the rest of your team.');
    assert.equal(teamLine(2, 1, null, true), 'You reported or checked 2 phish this round. Reporting warns IT and helps protect the rest of your team.');
    assert.equal(teamLine(0, 40, null, true), '');
});

test('teamLine: a strings.teamLine template keeps priority', () => {
    assert.equal(teamLine(2, 40, 'Thanks: {n} stopped for {team}.', true), 'Thanks: 2 stopped for 40.');
    // {team} with no size falls back to the default wording, the same with the flag on or off
    assert.equal(teamLine(2, null, 'For {team}', true), 'You reported or checked 2 phish this round. Reporting warns IT and helps protect the rest of your team.');
    assert.equal(teamLine(2, null, 'For {team}', false), 'You reported or checked 2 phish this round. Reporting warns IT and helps protect the rest of your team.');
});

test('caughtHow: "checked first" with the flag; the set verb override still wins; off is unchanged', () => {
    const { result } = resultFor(makeSet(), ans({ p1: 'report', p2: 'verify', r1: 'trust', r2: 'trust' }));
    assert.deepEqual(caughtHow(result, () => 'email'), ['1 reported', '1 checked by another route']);
    assert.deepEqual(caughtHow(result, () => 'email', null, false), ['1 reported', '1 checked by another route']);
    assert.deepEqual(caughtHow(result, () => 'email', null, true), ['1 reported', '1 checked first']);
    const verbs = (verdict) => (verdict === 'verify' ? 'rang back' : null);
    assert.deepEqual(caughtHow(result, () => 'email', verbs, true), ['1 reported', '1 rang back']);
});

test('genuineFeedbackText: "You checked X first" with the flag; off keeps "by another route first"', () => {
    const set = makeSet();
    const { messages } = buildTriageMessages(set, { globals: {} });
    const fb = genuineFeedback({ messages, answers: ans({ p1: 'report', p2: 'report', r1: 'trust', r2: 'verify' }), profile: 'awareness', titleOf: (m) => m.subject, scoring: null });
    assert.match(genuineFeedbackText(fb).trusted, /You checked this real one by another route first, which is just as right: ‘Lunch’\./);
    assert.match(genuineFeedbackText(fb, { checkedFirst: false }).trusted, /by another route first/);
    const on = genuineFeedbackText(fb, { checkedFirst: true });
    assert.match(on.trusted, /You checked this real one first, which is just as right: ‘Lunch’\./);
    assert.doesNotMatch(on.trusted, /another route/);
    const all = genuineFeedback({ messages, answers: ans({ p1: 'report', p2: 'report', r1: 'verify', r2: 'verify' }), profile: 'awareness', titleOf: (m) => m.subject, scoring: null });
    assert.match(genuineFeedbackText(all, { checkedFirst: true }).trusted, /You checked the real ones first, which is just as right/);
});

function debrief(set, answers, strings = {}) {
    const { result } = resultFor(set, answers);
    const h = document.createElement('div'); document.body.textContent = ''; document.body.appendChild(h);
    renderDebrief(h, { result, set, strings, teamSize: 40, onFinish() {} });
    return h;
}
const checks = ans({ p1: 'verify', p2: 'verify', r1: 'trust', r2: 'verify' });

test('debrief: with the flag on, summary, team line and genuine feedback say "checked first"', () => {
    setFlag({ checkedFirstWording: true });
    const h = debrief(makeSet(), checks);
    assert.match(h.querySelector('.aw-summary').textContent, /Phish caught: 2 of 2 \(2 checked first\)/);
    assert.equal(h.querySelector('.aw-team').textContent, 'You reported or checked 2 phish this round. Reporting warns IT and helps protect the 40 people on your team.');
    assert.match(h.querySelector('.aw-genuine-trusted').textContent, /You checked this real one first, which is just as right/);
    assert.doesNotMatch(h.textContent, /another route/);
});

test('debrief: with the flag off or unset, summary and genuine use "by another route"; the team line is unchanged', () => {
    for (const aw of [undefined, {}, { checkedFirstWording: false }]) {
        setFlag(aw);
        const h = debrief(makeSet(), checks);
        assert.match(h.querySelector('.aw-summary').textContent, /Phish caught: 2 of 2 \(2 checked by another route\)/);
        assert.equal(h.querySelector('.aw-team').textContent, 'You reported or checked 2 phish this round. Reporting warns IT and helps protect the 40 people on your team.');
        assert.match(h.querySelector('.aw-genuine-trusted').textContent, /by another route first/);
    }
});

test('debrief: a strings.teamLine template and a label verb override are untouched by the flag', () => {
    setFlag({ checkedFirstWording: true });
    const h = debrief(makeSet({ labels: { verdict: { verify: { label: 'Ring back', past: 'Rang back' } } } }), checks, { teamLine: 'Team note {n}/{team}' });
    assert.equal(h.querySelector('.aw-team').textContent, 'Team note 2/40');
    assert.match(h.querySelector('.aw-summary').textContent, /2 rang back/);
});

test('debrief: a set with no Verify results in no "checked" wording either way', () => {
    setFlag({ checkedFirstWording: true });
    const h = debrief(makeSet({ verifyVerdict: false }), ans({ p1: 'report', p2: 'report', r1: 'trust', r2: 'trust' }));
    assert.doesNotMatch(h.textContent, /checked first|another route/);
    assert.equal(h.querySelector('.aw-team').textContent, 'You reported or checked 2 phish this round. Reporting warns IT and helps protect the 40 people on your team.');
});

function resultCard(set, answers, params = {}) {
    document.body.textContent = '';
    const box = document.createElement('div'); document.body.appendChild(box);
    const scene = new InboxTriageMinigame(box, { set, skin: 'awareness', ...params });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init(); scene.start();
    for (const a of answers) scene.answers.set(a.id, { id: a.id, verdict: a.verdict, flags: [] });
    scene.step = 'result';
    scene._renderResult();
    scene._renderTeamTally(false);
    const num = (k) => scene.resultEl.querySelector(`.tri-numbers dd[data-number="${k}"]`)?.textContent;
    const dt = [...scene.resultEl.querySelectorAll('.tri-numbers dt')].map((n) => n.textContent);
    const out = { reported: num('reported'), verify: num('verify'), caught: num('phishCaught'), labels: dt, title: scene.teamEl.title };
    scene.cleanup?.();
    return out;
}

test('result card: the flag changes the result line, the row label, the caught split and the badge title', () => {
    const set = makeSet({ resultCopy: { caughtBreakdown: true } });
    const a = ans({ p1: 'report', p2: 'verify', r1: 'trust', r2: 'trust' });
    const on = resultCard(set, a, { social: { awareness: { checkedFirstWording: true } } });
    assert.equal(on.reported, '1 of 2, and 1 more checked first');
    assert.match(on.caught, /\(1 reported, 1 checked first\)/);
    assert.ok(on.labels.includes('Checked first'));
    assert.equal(on.title, 'Phish you reported or checked first this round');
    for (const social of [{}, { awareness: { checkedFirstWording: false } }]) {
        const off = resultCard(set, a, { social });
        assert.equal(off.reported, '1 of 2, and 1 more checked by another route');
        assert.ok(off.labels.includes('Checked by another route'));
        assert.equal(off.title, 'Phish you reported or checked by another route this round');
    }
});

test('result card: labels.teamBadgeTitle and a verify past-label override keep priority with the flag on', () => {
    const set = makeSet({ resultCopy: { caughtBreakdown: true }, labels: { teamBadgeTitle: 'My own title', verdict: { verify: { label: 'Ring back', past: 'Rang back' } } } });
    const a = ans({ p1: 'report', p2: 'verify', r1: 'trust', r2: 'trust' });
    const on = resultCard(set, a, { social: { awareness: { checkedFirstWording: true } } });
    assert.equal(on.title, 'My own title');
    assert.match(on.caught, /1 rang back/);
});

test('every combined shell sets the flag; no pinned shell and no twin does', () => {
    const PINNED = /^(ca_pre_|ca_post_|ca_annual_|room_aw_)/;
    let combined = 0;
    for (const d of readdirSync(join(root, 'scenarios')).sort()) {
        const f = join(root, 'scenarios', d, 'scenario.json.erb');
        if (!existsSync(f) || !/^ca[0-9]+_|^ca_/.test(d)) continue;
        const aw = JSON.parse(readFileSync(f, 'utf8'))?.social?.awareness;
        const isCombined = /^ca[0-9]+_/.test(d) && !d.endsWith('_defend');
        if (isCombined) combined += 1;
        assert.equal(aw?.checkedFirstWording === true, isCombined && !PINNED.test(d), `${d}: flag ${isCombined ? 'on' : 'off'}`);
    }
    assert.equal(combined, 20);
});
