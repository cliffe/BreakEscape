// Cyber Aware marks wording (MI3 review, sections 1 and 2): the check's brief states the 60/40
// split, the per-item score line says where a signs shortfall went, and a folded debrief says what
// a critical miss took off the figure. Copy only: no score changes. Campaign and analyst sets, sets
// with their own numbers, show_result false and a reopened debrief whose figure differs keep the
// old text or show nothing.
// Run with: node test/js/ca-marks-wording.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-marks-wording-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js',
    'minigames/episode-runner/flip-view.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/episode-model.js',
    'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js',
    'minigames/episode-runner/role-swap.js', 'systems/awareness-measure.js'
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

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { messageScoreLine, signsShortfallLine } = await load('minigames/inbox-triage/triage-flags.js');
const { scoreTriage } = await load('minigames/inbox-triage/triage-scoring.js');
const { buildTriageResult } = await load('minigames/inbox-triage/triage-result.js');
const { renderDebrief, penaltyLine } = await load('minigames/episode-runner/debrief-view.js');
const { InboxTriageMinigame } = await load('minigames/inbox-triage/inbox-triage-minigame.js');

const PLAIN_BRIEF = 'Finishing the check is what counts here.';
const COST_BRIEF = (noun) => `Finishing the check is what counts here. Each ${noun} is marked out of 100: 60 for the right choice and 40 for the signs. A real one keeps the 40 if you tick nothing.`;
const NEW_BRIEF = (noun) => `Finishing the check is what counts here. Each ${noun} is marked out of 100: 60 for the right choice and 40 for the signs, which you earn on a scam by ticking the ones you spotted (a real one gets the 40 anyway).`;

// ── fixtures ─────────────────────────────────────────────────────────────────
const phish = (id, flags = ['lookalike_domain', 'padlock_myth'], extra = {}) => ({
    id, from: { name: 'IT', address: 'it@examp1e-it.example' }, to: 'you@example.example', subject: `Phish ${id}`, time: '09:00',
    body: 'Update now.', truth: { isPhish: true, flags, ...extra }
});
const real = (id, extra = {}) => ({
    id, from: { name: 'Sam', address: 'sam@example.example' }, to: 'you@example.example', subject: `Real ${id}`, time: '09:05',
    body: 'Hello.', truth: { isPhish: false, flags: [], whyFine: { default: 'It is fine.' }, ...extra }
});
const perFor = (msg, answer, profile = 'awareness', scoring = null) =>
    scoreTriage({ messages: [msg], answers: [{ id: msg.id, ...answer }], profile, scoring }).perMessage[0];
const detail = (msg, answer, profile = 'awareness', scoring = null) =>
    ({ per: perFor(msg, answer, profile, scoring), kind: msg.kind || 'email', profile, scoring });

// ── line 2: the per-item score line ──────────────────────────────────────────
test('score line: right choice, 0 of 2 signs, says where the 40 went', () => {
    const m = phish('p');
    const d = detail(m, { verdict: 'report', flags: ['none'] });
    assert.equal(d.per.score, 60);
    assert.equal(messageScoreLine(null, 60, d),
        'Score for this message: 60 of 100. The right choice earns 60; the other 40 is for ticking its signs, and you spotted 0 of its 2.');
    const one = detail(m, { verdict: 'report', flags: ['lookalike_domain'] });
    assert.equal(messageScoreLine(undefined, one.per.score, one),
        'Score for this message: 80 of 100. The right choice earns 60; the other 40 is for ticking its signs, and you spotted 1 of its 2.');
});

test('score line: full marks, genuine items, wrong choices and no detail keep the old line', () => {
    const m = phish('p');
    const full = detail(m, { verdict: 'report', flags: ['lookalike_domain', 'padlock_myth'] });
    assert.equal(messageScoreLine(null, 100, full), 'Score for this message: 100 of 100');
    const g = real('g');
    assert.equal(messageScoreLine(null, 100, detail(g, { verdict: 'report', flags: [] })), 'Score for this message: 100 of 100');
    const del = detail(m, { verdict: 'delete', flags: [] });
    assert.equal(messageScoreLine(null, 30, del), 'Score for this message: 30 of 100', 'Delete is not the full 60');
    const tr = detail(m, { verdict: 'trust', flags: ['lookalike_domain'] });
    assert.equal(messageScoreLine(null, tr.per.score, tr), `Score for this message: ${tr.per.score} of 100`);
    assert.equal(messageScoreLine(null, 60), 'Score for this message: 60 of 100');
});

test('score line: a campaign/analyst set is unchanged byte for byte', () => {
    const m = phish('p');
    const d = detail(m, { verdict: 'report', flags: [] }, 'analyst');
    assert.equal(d.per.score, 60);
    assert.equal(messageScoreLine(null, 60, d), 'Score for this message: 60 of 100');
});

test('score line: sets with their own numbers or wording never get a 60/40 sentence', () => {
    const m = phish('p');
    const d = detail(m, { verdict: 'report', flags: [] });
    // labels.cardScore keeps its own template (ca10, ca12, ca17_defend ...).
    assert.equal(messageScoreLine({ cardScore: 'Points on this one: {score} of 100' }, 60, d), 'Points on this one: 60 of 100');
    // Authored verdict points below 60: the choice did not earn 60, so nothing is said.
    const own = phish('o', undefined, { verdictPoints: { report: 50 } });
    const od = detail(own, { verdict: 'report', flags: [] });
    assert.equal(od.per.score, 50);
    assert.equal(messageScoreLine(null, 50, od), 'Score for this message: 50 of 100');
    // Tells credited by the verdict (full marks without ticks).
    const push = { ...phish('push1', ['unexpectedPrompt']), kind: 'push' };
    const credited = { tellsCreditedByVerdict: ['push'] };
    const cd = detail(push, { verdict: 'report', flags: [] }, 'awareness', credited);
    assert.equal(messageScoreLine(null, cd.per.score, cd), `Score for this message: ${cd.per.score} of 100`);
    // Wrong ticks cost points: with none ticked the sentence is still true, so it shows.
    const fc = { falseClaimsCost: true };
    const fd = detail(m, { verdict: 'report', flags: [] }, 'awareness', fc);
    assert.equal(signsShortfallLine(fd.per.score, fd),
        'The right choice earns 60; the other 40 is for ticking its signs, and you spotted 0 of its 2.');
    // A figure on the card that differs from the item's own marking (a stored score) is not explained.
    assert.equal(messageScoreLine(null, 70, d), 'Score for this message: 70 of 100');
});

// ── line 1: the check's brief ────────────────────────────────────────────────
let current = null;
function open(set, params = {}) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    set = { confirmPrompt: false, ...set };
    const scene = new InboxTriageMinigame(container, { set, social: { triageSets: [set] }, ...params });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    return scene;
}
const briefScore = (s) => s.container.querySelector('.tri-brief-score')?.textContent ?? null;
const checkSet = (over = {}) => ({
    id: 'chk', title: 'Check', stage: 'pre', scoringProfile: 'awareness', feedbackMode: 'end',
    outcome: { setGlobalPrefix: 'chk_', passPercent: 0 }, messages: [phish('p1'), real('r1')], ...over
});

test('brief: an awareness pre/post check states the 60/40 split, with the set noun', () => {
    assert.equal(briefScore(open(checkSet())), NEW_BRIEF('message'));
    assert.equal(briefScore(open(checkSet({ stage: 'post' }))), NEW_BRIEF('message'));
    const calls = [{ ...phish('c1', ['callbackNumber']), kind: 'call', callerId: 'Caller' }, { ...real('c2'), kind: 'call', callerId: 'Sam' }];
    assert.equal(briefScore(open(checkSet({ messages: calls }))), NEW_BRIEF('call'));
});

test('brief: analyst checks, sets with their own points and scored rounds keep their text', () => {
    assert.equal(briefScore(open(checkSet({ scoringProfile: 'analyst' }))), PLAIN_BRIEF);
    assert.equal(briefScore(open(checkSet({ messages: [phish('p1', undefined, { verdictPoints: { delete: 60 } }), real('r1')] }))), PLAIN_BRIEF);
    assert.equal(briefScore(open(checkSet({ scoring: { kindPoints: { email: { delete: 60 } } } }))), PLAIN_BRIEF);
    assert.equal(briefScore(open(checkSet({ scoring: { falseClaimsCost: true } }))), COST_BRIEF('message'));
    assert.equal(briefScore(open(checkSet({ scoring: { falseClaimsCost: true, kindPoints: { email: { delete: 60 } } } }))), PLAIN_BRIEF, 'another reason too');
    assert.equal(briefScore(open(checkSet({ stage: 'mission' }))), 'Right call is most of the score; naming the flags is the rest.');
    assert.equal(briefScore(open(checkSet({ compactBrief: true }))), null);
});

test('brief: a check with a pass mark says so before Start, and never that finishing is what counts', () => {
    const passBrief = (n) => `You need ${n}% to pass this check. If you fall short, you can try again from the course page while the check is open to you.`;
    const text = (s) => s.container.querySelector('.tri-brief').textContent;
    const split = NEW_BRIEF('message').slice(PLAIN_BRIEF.length);
    const own = { setGlobalPrefix: 'chk_', passPercent: 70 };
    for (const stage of ['pre', 'post']) {
        for (const mark of [80, 65]) {
            const s = open(checkSet({ stage }), { hostPassPercent: mark });
            assert.equal(briefScore(s), passBrief(mark) + split, `${stage} ${mark}`);
            assert.doesNotMatch(text(s), /what counts here|just to see where you are/, `${stage} ${mark}`);
            assert.match(text(s), /You'll see what you got right and wrong at the end\./, `${stage} ${mark}`);
        }
        assert.equal(briefScore(open(checkSet({ stage, outcome: own }))), passBrief(70) + split, 'the set has its own mark');
        assert.equal(briefScore(open(checkSet({ stage, outcome: own }), { hostPassPercent: 80 })), passBrief(80) + split, 'the host mark wins');
        assert.equal(briefScore(open(checkSet({ stage, compactBrief: true }), { hostPassPercent: 80 })), passBrief(80), 'compact');
        for (const none of [null, undefined, 0]) {
            const s = open(checkSet({ stage }), { hostPassPercent: none });
            assert.equal(briefScore(s), NEW_BRIEF('message'), `${stage} ${none}`);
            assert.doesNotMatch(text(s), /to pass this check/);
        }
    }
    assert.match(text(open(checkSet({ stage: 'pre' }))), /just to see where you are/, 'no mark: the pre check keeps its line');
    const round = open(checkSet({ stage: 'mission' }), { hostPassPercent: 80 });
    assert.doesNotMatch(text(round), /to pass this check/, 'an episode round is not a check');
});

test('brief: every real ca_pre_*/ca_post_* set states the split with the wrong-tick wording', () => {
    const fs = readFileSync;
    const ids = ['data_conduct', 'executive', 'finance', 'general_v2', 'helpdesk', 'hr', 'mobile'];
    let n = 0;
    for (const stage of ['pre', 'post']) for (const id of ids) for (const half of ['ab', 'ba']) {
        const j = JSON.parse(fs(join(root, `scenarios/ca_${stage}_${id}_${half}/scenario.json.erb`), 'utf8'));
        for (const set of j.social.triageSets) {
            const s = open(set, { social: { ...j.social, triageSets: j.social.triageSets } });
            assert.equal(set.scoring?.falseClaimsCost, true, `${stage}_${id}_${half} ${set.id}`);
            assert.match(briefScore(s), /^Finishing the check is what counts here\.( Each [^:]+ is marked out of 100: 60 for the right choice and 40 for the signs\. A real one keeps the 40 if you tick nothing, unless the choice is wrong\.)?$/, `${stage}_${id}_${half} ${set.id}`);
            n += 1;
        }
    }
    assert.ok(n >= 28);
});

test('triage review card: awareness gets the sentence, analyst and show_result false do not', () => {
    const set = (over) => ({ id: 'rnd', title: 'Round', stage: 'mission', feedbackMode: 'immediate', outcome: { setGlobalPrefix: 'r_', passPercent: 0 }, messages: [phish('p1')], ...over });
    const answer = (s) => {
        s.container.querySelector('.tri-start').click();
        s.container.querySelector('.mail-row[data-id="p1"]').click();
        s.container.querySelector('.tri-verdict[data-verdict="report"]').click();
        s.container.querySelector('.tri-confirm').click();
        return s.container.querySelector('.tri-card-score')?.textContent ?? null;
    };
    assert.equal(answer(open(set({ scoringProfile: 'awareness' }))),
        'Score for this message: 60 of 100. The right choice earns 60; the other 40 is for ticking its signs, and you spotted 0 of its 2.');
    assert.equal(answer(open(set({ scoringProfile: 'analyst' }))), 'Score for this message: 60 of 100');
    assert.equal(answer(open(set({ scoringProfile: 'awareness' }), { showResult: false })), null);
});

// ── line 3: the folded debrief's penalty line ───────────────────────────────
const ca01 = JSON.parse(readFileSync(join(root, 'scenarios/ca01_invoice_fraud/scenario.json.erb'), 'utf8'))
    .social.triageSets.find((s) => s.id === 'e1_payments_inbox');
const allFlags = (id) => ca01.messages.find((m) => m.id === id).truth.flags;
const ca01Answers = [
    { id: 'e1_harlow_invoice', verdict: 'report', flags: [] },
    { id: 'e1_lookalike_bank', verdict: 'report', flags: allFlags('e1_lookalike_bank') },
    { id: 'e1_po_pennine', verdict: 'trust', flags: [] },
    { id: 'e1_pennine_bank_calm', verdict: 'report', flags: allFlags('e1_pennine_bank_calm') },
    { id: 'e1_ceo_wire', verdict: 'report', flags: allFlags('e1_ceo_wire') },
    { id: 'e1_bank_confirmed', verdict: 'trust', flags: [] },
    { id: 'e1_harlow_bank_change', verdict: 'trust', flags: [] }
];
const ca01Result = () => {
    const s = scoreTriage({ messages: ca01.messages, answers: ca01Answers, profile: 'awareness', bands: ca01.bands, scoring: ca01.scoring || null });
    return buildTriageResult(s, ca01Answers, { setId: ca01.id, stage: 'mission', profile: 'awareness', total: ca01.messages.length });
};
const debrief = (opts) => {
    document.body.innerHTML = '';
    const host = document.createElement('div');
    document.body.appendChild(host);
    renderDebrief(host, { onFinish() {}, ...opts });
    return host;
};
const penaltyText = (host) => host.querySelector('.aw-penalty')?.textContent ?? null;

test('debrief: the real ca01 round (68 from 83) names the 15 points', () => {
    const r = ca01Result();
    assert.equal(r.percent, 68);
    assert.deepEqual(r.answers.map((a) => a.score), [80, 100, 100, 100, 100, 100, 0]);
    const host = debrief({ result: r, set: ca01, folded: true, showScore: true });
    assert.equal(penaltyText(host),
        "Your 7 scores average 83%. 15 points come off that for trusting a phish email ('INV-2217: updated bank details before the run'), so the figure is 68%.");
    assert.equal(host.querySelector('.aw-band-score').textContent, '68%', 'the figure shown agrees');
});

test('debrief: no line when scores are hidden, the card was not folded, or no penalty was taken', () => {
    assert.equal(penaltyText(debrief({ result: ca01Result(), set: ca01, folded: true, showScore: false })), null);
    assert.equal(penaltyText(debrief({ result: ca01Result(), set: ca01, folded: false, showScore: true })), null);
    const clean = { ...ca01Result(), criticalMisses: [], criticalPenalty: 0 };
    assert.equal(penaltyText(debrief({ result: clean, set: ca01, folded: true, showScore: true })), null);
});

test('debrief: a set with its own penalty states its real number', () => {
    const set = { ...ca01, scoring: { ...ca01.scoring, criticalPenalty: 5 } };
    const s = scoreTriage({ messages: set.messages, answers: ca01Answers, profile: 'awareness', scoring: set.scoring });
    const r = buildTriageResult(s, ca01Answers, { setId: set.id, stage: 'mission', profile: 'awareness', total: 7 });
    assert.equal(r.percent, 78);
    assert.equal(penaltyLine(r, set),
        "Your 7 scores average 83%. 5 points come off that for trusting a phish email ('INV-2217: updated bank details before the run'), so the figure is 78%.");
});

test('debrief: clamped at 0 says the figure stops there', () => {
    const msgs = [phish('a'), phish('b')];
    const answers = [{ id: 'a', verdict: 'trust', flags: [] }, { id: 'b', verdict: 'trust', flags: ['lookalike_domain'] }];
    const s = scoreTriage({ messages: msgs, answers, profile: 'awareness' });
    const r = buildTriageResult(s, answers, { setId: 'x', stage: 'mission', profile: 'awareness', total: 2 });
    assert.equal(r.percent, 0);
    assert.equal(r.clamped, true);
    assert.equal(penaltyLine(r, { messages: msgs }),
        "Your 2 scores average 10%. 30 points come off that for trusting a phish email ('Phish a' and 'Phish b'), so the figure stops at 0%.");
});

test('debrief: critical misses of two kinds are both named, joined by "and"', () => {
    const msgs = [phish('a'), { ...phish('b'), kind: 'push' }];
    const result = {
        percent: 50, criticalPenalty: 30, criticalMisses: ['a', 'b'], criticalKinds: ['email', 'push'], criticalLabels: [null, null],
        answers: [{ id: 'a', score: 60 }, { id: 'b', score: 100 }]
    };
    assert.equal(penaltyLine(result, { messages: msgs }),
        "Your 2 scores average 80%. 30 points come off that for trusting a phish email ('Phish a') and approving a sign-in you didn't start ('IT'), so the figure is 50%.");
});

test('debrief: a trusted phish that scored 0 without being a critical miss is said to be counted', () => {
    const msgs = [phish('a'), phish('b'), { ...phish('c'), kind: 'call' }, phish('d')];
    const result = {
        percent: 0, criticalPenalty: 30, criticalMisses: ['a'], criticalKinds: ['email'], criticalLabels: [null],
        answers: [{ id: 'a', verdict: 'trust', score: 0, isPhish: true }, { id: 'b', verdict: 'trust', score: 0, isPhish: true },
            { id: 'c', verdict: 'trust', score: 0, isPhish: true }, { id: 'd', verdict: 'delete', score: 0, isPhish: true }]
    };
    assert.match(penaltyLine(result, { messages: msgs }),
        /stops at 0%\. Trusting 'Phish b' and complying with '[^']+' scored 0 too, which is already in that average\.$/);
});

test('debrief: a 1-point penalty reads "1 point comes"', () => {
    const set = { ...ca01, scoring: { ...ca01.scoring, criticalPenalty: 1 } };
    const s = scoreTriage({ messages: set.messages, answers: ca01Answers, profile: 'awareness', scoring: set.scoring });
    const r = buildTriageResult(s, ca01Answers, { setId: set.id, stage: 'mission', profile: 'awareness', total: 7 });
    assert.equal(r.percent, 82);
    assert.equal(penaltyLine(r, set),
        "Your 7 scores average 83%. 1 point comes off that for trusting a phish email ('INV-2217: updated bank details before the run'), so the figure is 82%.");
});

test('debrief: a reopened round whose stored figure differs shows no line; one that agrees does', () => {
    const stored = { ...ca01Result(), percent: 72 }; // stored figure wins on a reopen
    const host = debrief({ result: stored, set: ca01, folded: true, showScore: true });
    assert.equal(penaltyText(host), null);
    assert.equal(host.querySelector('.aw-band-score').textContent, '72%');
    const agrees = { ...ca01Result(), percent: 68 };
    assert.match(penaltyText(debrief({ result: agrees, set: ca01, folded: true, showScore: true })), /so the figure is 68%\.$/);
});

test('debrief card: the signs sentence on an awareness card, not with labels.cardScore', () => {
    const m = phish('p');
    const result = { answers: [{ id: 'p', verdict: 'report', flags: [], score: 60 }] };
    const host = debrief({ result, set: { messages: [m] }, showScore: true });
    assert.equal(host.querySelector('.aw-card-score')?.textContent,
        'Score for this message: 60 of 100. The right choice earns 60; the other 40 is for ticking its signs, and you spotted 0 of its 2.');
    const own = debrief({ result, set: { messages: [m], labels: { cardScore: 'Points: {score}' } }, showScore: true });
    assert.equal(own.querySelector('.aw-card-score')?.textContent, 'Points: 60');
});

// ── line 4: Delete earns half the choice marks (inbox review card only) ─────
const { deleteMarksLine } = await load('minigames/inbox-triage/triage-flags.js');
const { verdictRow } = await load('minigames/inbox-triage/triage-scoring.js');
const GENUINE_DELETE = 'Deleting a real one earns half the marks for the choice (30 of 60), plus the 40 every real one gets for signs.';
const SCAM_DELETE = 'Deleting it earns half the marks for the choice (30 of 60).';
const delDetail = (msg, answer, profile = 'awareness', scoring = null) =>
    ({ ...detail(msg, answer, profile, scoring), explainDelete: true, row: verdictRow(msg.truth, msg.kind || 'email', profile, scoring) });

test('delete line: a real email deleted scores 70 and says where it came from', () => {
    const g = real('g');
    const d = delDetail(g, { verdict: 'delete', flags: [] });
    assert.equal(d.per.score, 70, 'figure unchanged');
    assert.equal(d.per.verdictPoints, 30);
    assert.equal(d.per.flagPoints, 40);
    assert.equal(messageScoreLine(null, 70, d), `Score for this message: 70 of 100. ${GENUINE_DELETE}`);
    // ca01's real items author report: 30; Delete is still 30 of a best 60 (Trust), so it shows.
    const own = real('o', { verdictPoints: { report: 30 } });
    const od = delDetail(own, { verdict: 'delete', flags: [] });
    assert.equal(od.per.score, 70);
    assert.equal(messageScoreLine(null, 70, od), `Score for this message: 70 of 100. ${GENUINE_DELETE}`);
});

test('delete line: a scam deleted says reporting warns others; the signs part is unchanged', () => {
    const m = phish('p');
    const none = delDetail(m, { verdict: 'delete', flags: [] });
    assert.equal(none.per.score, 30);
    assert.equal(messageScoreLine(null, 30, none), `Score for this message: 30 of 100. ${SCAM_DELETE}`);
    const one = delDetail(m, { verdict: 'delete', flags: ['lookalike_domain'] });
    assert.equal(one.per.score, 50);
    assert.equal(messageScoreLine(null, 50, one), `Score for this message: 50 of 100. ${SCAM_DELETE}`);
});

test('delete line: overrides that change the numbers, relabels and other kinds keep the plain line', () => {
    const own = phish('o', undefined, { verdictPoints: { delete: 20 } });
    const od = delDetail(own, { verdict: 'delete', flags: [] });
    assert.equal(od.per.score, 20);
    assert.equal(messageScoreLine(null, 20, od), 'Score for this message: 20 of 100');
    const rep = phish('r', undefined, { verdictPoints: { report: 50 } });
    const rd = delDetail(rep, { verdict: 'delete', flags: [] });
    assert.equal(messageScoreLine(null, rd.per.score, rd), 'Score for this message: 30 of 100', 'Report not worth 60');
    const kp = { kindPoints: { email: { real: { trust: 40, report: 40, verify: 40 } } } };
    const kd = delDetail(real('k'), { verdict: 'delete', flags: [] }, 'awareness', kp);
    assert.equal(kd.per.score, 70);
    assert.equal(messageScoreLine(null, 70, kd), 'Score for this message: 70 of 100', 'best choice not 60');
    const fc = delDetail(real('f'), { verdict: 'delete', flags: [] }, 'awareness', { falseClaimsCost: true });
    assert.doesNotMatch(deleteMarksLine(fc.per.score, fc), /every real one/);
    const g = delDetail(real('g'), { verdict: 'delete', flags: [] });
    assert.equal(messageScoreLine({ verdict: { delete: { label: 'Bin it' } } }, 70, g), 'Score for this message: 70 of 100');
    assert.equal(messageScoreLine({ cardScore: 'Points: {score}' }, 70, g), 'Points: 70');
    const call = { ...real('c'), kind: 'call', callerId: 'Sam' };
    const cd = delDetail(call, { verdict: 'delete', flags: [] });
    assert.equal(messageScoreLine(null, cd.per.score, cd), `Score for this message: ${cd.per.score} of 100`, 'email only');
    assert.equal(messageScoreLine(null, 70, { ...g, explainDelete: false }), 'Score for this message: 70 of 100');
    assert.equal(messageScoreLine(null, 60, g), 'Score for this message: 60 of 100', 'a figure that differs is not explained');
    const tr = delDetail(real('t'), { verdict: 'trust', flags: [] });
    assert.equal(messageScoreLine(null, 100, tr), 'Score for this message: 100 of 100');
});

test('delete line: an analyst set is unchanged byte for byte', () => {
    const d = delDetail(phish('p'), { verdict: 'delete', flags: [] }, 'analyst');
    assert.equal(d.per.score, 30);
    assert.equal(messageScoreLine(null, 30, d), 'Score for this message: 30 of 100');
    const g = delDetail(real('g'), { verdict: 'delete', flags: [] }, 'analyst');
    assert.equal(messageScoreLine(null, g.per.score, g), `Score for this message: ${g.per.score} of 100`);
});

const deleteOn = (s, id) => {
    s.container.querySelector('.tri-start').click();
    s.container.querySelector(`.mail-row[data-id="${id}"]`).click();
    s.container.querySelector('.tri-verdict[data-verdict="delete"]').click();
    s.container.querySelector('.tri-confirm').click();
    return s.container.querySelector('.tri-card-score')?.textContent ?? null;
};
const round = (over) => ({ id: 'rnd', title: 'Round', stage: 'mission', feedbackMode: 'immediate', outcome: { setGlobalPrefix: 'r_', passPercent: 0 }, messages: [phish('p1'), real('r1')], ...over });

test('triage review card: Delete on a real and a scam email, awareness only', () => {
    assert.equal(deleteOn(open(round({ scoringProfile: 'awareness' })), 'r1'), `Score for this message: 70 of 100. ${GENUINE_DELETE}`);
    assert.equal(deleteOn(open(round({ scoringProfile: 'awareness' })), 'p1'), `Score for this message: 30 of 100. ${SCAM_DELETE}`);
    assert.equal(deleteOn(open(round({ scoringProfile: 'analyst' })), 'p1'), 'Score for this message: 30 of 100');
    assert.equal(deleteOn(open(round({ scoringProfile: 'awareness', scoring: { kindPoints: { email: { delete: 10 } } } })), 'r1'),
        'Score for this message: 50 of 100');
    assert.equal(deleteOn(open(round({ scoringProfile: 'awareness' }), { showResult: false }), 'r1'), null);
});

test('triage review card: the real ca01 inbox, a real email deleted', () => {
    const s = open(ca01);
    // ca01 scores on choice bands: deleting a genuine email is Wrong, so no half-marks line.
    assert.equal(deleteOn(s, 'e1_po_pennine'), 'Score for this message: 0 of 100');
});

test('debrief card: a deleted item shows its figure without the delete line', () => {
    const g = real('g');
    const host = debrief({ result: { answers: [{ id: 'g', verdict: 'delete', flags: [], score: 70 }] }, set: { messages: [g] }, showScore: true });
    assert.equal(host.querySelector('.aw-card-score')?.textContent, 'Score for this message: 70 of 100');
    const p = phish('p');
    const ph = debrief({ result: { answers: [{ id: 'p', verdict: 'delete', flags: [], score: 30 }] }, set: { messages: [p] }, showScore: true });
    assert.equal(ph.querySelector('.aw-card-score')?.textContent, 'Score for this message: 30 of 100');
});
