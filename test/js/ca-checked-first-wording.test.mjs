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
const { scoreTriage, caughtHow, genuineFeedback, genuineFeedbackText, checkedFirstWordingOf, checkedFirstWordingNow, plainTeamLineOf, plainTeamLineNow } = await mod('minigames/inbox-triage/triage-scoring.js');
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

test('plainTeamLineOf/Now: true only for a literal true; the host page boolean wins', () => {
    assert.equal(plainTeamLineOf(undefined), false);
    assert.equal(plainTeamLineOf({ awareness: {} }), false);
    assert.equal(plainTeamLineOf({ awareness: { plainTeamLine: 'true' } }), false);
    assert.equal(plainTeamLineOf({ awareness: { plainTeamLine: true } }), true);
    assert.equal(plainTeamLineOf({ awareness: { plainTeamLine: true } }, { awareness: { plainTeamLine: false } }), false);
    assert.equal(plainTeamLineOf({ awareness: {} }, { awareness: { plainTeamLine: true } }), true);
    setFlag({ plainTeamLine: true });
    assert.equal(plainTeamLineNow(), true);
    setFlag({});
    assert.equal(plainTeamLineNow(), false);
});

test('debrief: plainTeamLine alone corrects the team line but leaves "checked by another route" as before', () => {
    setFlag({ plainTeamLine: true });
    const h = debrief(makeSet(), checks);
    assert.equal(h.querySelector('.aw-team').textContent, 'You reported or checked 2 phish this round. Reporting warns IT and helps protect the 40 people on your team.');
    assert.match(h.querySelector('.aw-summary').textContent, /Phish caught: 2 of 2 \(2 checked by another route\)/);
});

test('result card badge: the default reads plainly under either switch, and keeps the old words with neither', () => {
    const set = makeSet();
    const a = ans({ p1: 'report', p2: 'verify', r1: 'trust', r2: 'trust' });
    const badge = (social) => resultCard(set, a, { social }).badge.replace(/\s+/g, ' ').trim();
    assert.equal(badge({ awareness: { plainTeamLine: true } }), 'Phish reported or checked: 2');
    assert.equal(badge({ awareness: { checkedFirstWording: true } }), 'Phish reported or checked: 2');
    assert.equal(badge({}), 'Phish stopped for the team: 2');
});

test('teamLine: the default (off) is unchanged; the flag gives the corrected wording, singular and plural, sized and unsized', () => {
    assert.equal(teamLine(1, 40), 'Your reports and checks this round kept one phish away from the 40 people on your team.');
    assert.equal(teamLine(3, null), 'Your reports and checks this round kept 3 phish away from the rest of your team.');
    assert.equal(teamLine(1, 40, null, true), 'You reported or checked one phish this round. Reporting warns IT and helps protect the 40 people on your team.');
    assert.equal(teamLine(3, 40, null, true), 'You reported or checked 3 phish this round. Reporting warns IT and helps protect the 40 people on your team.');
    assert.equal(teamLine(1, null, null, true), 'You reported or checked one phish this round. Reporting warns IT and helps protect the rest of your team.');
    assert.equal(teamLine(2, 1, null, true), 'You reported or checked 2 phish this round. Reporting warns IT and helps protect the rest of your team.');
    assert.equal(teamLine(0, 40, null, true), '');
});

test('teamLine: the checks say what the learner did instead of acting; one and none read properly', () => {
    const line = (n, size = 40, template = null, split = null) => teamLine(n, size, template, true, split, true);
    assert.equal(line(4), 'You reported or checked 4 phish this round instead of acting on them.');
    assert.equal(line(2, null), 'You reported or checked 2 phish this round instead of acting on them.');
    assert.equal(line(1), 'You reported or checked one phish this round instead of acting on it.');
    assert.equal(line(0), '');
    // A ring to the caller's own number is not a check, with or without a full split
    assert.equal(line(3, 40, null, { rungGiven: 1 }), 'You reported or checked 2 phish this round instead of acting on them.');
    assert.equal(line(2, 40, null, { reported: 1, checked: 1, rungGiven: 1 }), 'You reported or checked one phish this round instead of acting on it.');
    assert.match(line(1, 40, null, { rungGiven: 1 }), /that ring was not a separate check/);
    assert.equal(line(2, 40, 'Thanks: {n}.'), 'Thanks: 2.');
});

test('teamLine: a strings.teamLine template keeps priority with the flag on', () => {
    assert.equal(teamLine(2, 40, 'Thanks: {n} stopped for {team}.', true), 'Thanks: 2 stopped for 40.');
    // {team} with no size falls back to the default wording, which is the flag's corrected wording when on
    assert.equal(teamLine(2, null, 'For {team}', true), 'You reported or checked 2 phish this round. Reporting warns IT and helps protect the rest of your team.');
    assert.equal(teamLine(2, null, 'For {team}', false), 'Your reports and checks this round kept 2 phish away from the rest of your team.');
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
    assert.match(on.trusted, /You checked this real one first, which is also a right answer: ‘Lunch’\./);
    assert.doesNotMatch(on.trusted, /another route/);
    const all = genuineFeedback({ messages, answers: ans({ p1: 'report', p2: 'report', r1: 'verify', r2: 'verify' }), profile: 'awareness', titleOf: (m) => m.subject, scoring: null });
    assert.match(genuineFeedbackText(all, { checkedFirst: true }).trusted, /You checked the real ones first, which is also a right answer/);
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
    assert.match(h.querySelector('.aw-genuine-trusted').textContent, /You checked this real one first, which is also a right answer/);
    assert.doesNotMatch(h.textContent, /another route/);
});

test('debrief: with the flag off or unset, every string is the old one', () => {
    for (const aw of [undefined, {}, { checkedFirstWording: false }]) {
        setFlag(aw);
        const h = debrief(makeSet(), checks);
        assert.match(h.querySelector('.aw-summary').textContent, /Phish caught: 2 of 2 \(2 checked by another route\)/);
        assert.equal(h.querySelector('.aw-team').textContent, 'Your reports and checks this round kept 2 phish away from the 40 people on your team.');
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

test('debrief: truth.cardReportLine is the card line for Report only', () => {
    const line = 'Reported. The desk can sort it for them.';
    const messages = msgs();
    messages[0].truth.cardReportLine = line;
    const set = makeSet({ messages });
    const report = ans({ p1: 'report', p2: 'report', r1: 'trust', r2: 'trust' });
    assert.equal(debrief(set, report).textContent.split(line).length - 1, 1, 'only the message that carries it');
    assert.ok(!debrief(set, ans({ p1: 'trust', p2: 'report', r1: 'trust', r2: 'trust' })).textContent.includes(line));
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
    const out = { reported: num('reported'), verify: num('verify'), caught: num('phishCaught'), labels: dt, title: scene.teamEl.title, badge: scene.teamEl.textContent };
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

// The team-line correction (debrief team line + in-play badge) reaches every combined shell, every
// _defend twin, the start and end checks and the annual refresher. The combined shells carry it through
// checkedFirstWording; the rest through plainTeamLine (a separate boolean, so checkedFirstWording keeps
// governing the "checked first" words only).
test('plainTeamLine is set on every _defend twin, check and annual shell and no other', () => {
    const CHECK = /^(ca_pre_|ca_post_|ca_annual_)/;
    let twins = 0;
    let checks = 0;
    for (const d of readdirSync(join(root, 'scenarios')).sort()) {
        const f = join(root, 'scenarios', d, 'scenario.json.erb');
        if (!existsSync(f) || !/^ca[0-9]+_|^ca_/.test(d)) continue;
        const aw = JSON.parse(readFileSync(f, 'utf8'))?.social?.awareness;
        const isTwin = /^ca[0-9]+_/.test(d) && d.endsWith('_defend');
        const isCombined = /^ca[0-9]+_/.test(d) && !d.endsWith('_defend');
        const isCheck = CHECK.test(d);
        if (isTwin) twins += 1;
        if (isCheck) checks += 1;
        assert.equal(aw?.plainTeamLine === true, isTwin || isCheck, `${d}: plainTeamLine ${isTwin || isCheck ? 'on' : 'off'}`);
        const corrected = aw?.checkedFirstWording === true || aw?.plainTeamLine === true;
        assert.equal(corrected, isCombined || isTwin || isCheck, `${d}: team-line correction ${isCombined || isTwin || isCheck ? 'on' : 'off'}`);
    }
    assert.equal(twins, 20);
    assert.equal(checks, 29);
});
