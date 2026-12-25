// Marks engine display under scoring.choiceBands (the switch), results side: the weakest-skill
// counts, fair-to-notice rows and the real-messages count line. Without the switch every line
// reads as before.
// Run with: node test/js/triage-bands-results-display.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };

globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };

const root = new URL('../../', import.meta.url);
const js = 'public/break_escape/js/minigames/';
// The inbox-triage minigame from a copy (its imports need a module package beside them).
const here = dirname(fileURLToPath(import.meta.url));
const jsDir = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'triage-bands-results-'));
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
    writeFileSync(join(dir, rel), readFileSync(join(jsDir, rel), 'utf8'));
}
const { InboxTriageMinigame } = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/inbox-triage-minigame.js')));
const { renderDebrief } = await import(new URL(`${js}episode-runner/debrief-view.js`, root));
const { scoreTriage } = await import(new URL(`${js}inbox-triage/triage-scoring.js`, root));
const { messageScoreLine } = await import(new URL(`${js}inbox-triage/triage-flags.js`, root));
const { deskAnswers } = await import(new URL(`${js}episode-runner/desk-mode.js`, root));

const ON = { choiceBands: true, falseClaimsCost: true };

// ── item 1: count only signs from people the learner was asked about ───────────────────────────
const visitor = (id) => ({ id, from: { name: `Visitor ${id}`, address: `${id}@visit.example` }, subject: `Visitor ${id}`,
    truth: { isPhish: true, flags: ['no_escort', 'tailgating'], ifTrusted: 'They reach the floor.' } });

function weakLine(scoring, answers) {
    const messages = ['v1', 'v2', 'v3'].map(visitor);
    const set = { id: 'desk', title: 'Desk', scoringProfile: 'awareness', verifyVerdict: true, messages, ...(scoring ? { scoring } : {}) };
    const r = scoreTriage({ messages, answers, profile: 'awareness', scoring });
    const box = document.createElement('div');
    renderDebrief(box, { result: { ...r, answers }, set, folded: true });
    return box.querySelector('.aw-weakest')?.textContent ?? null;
}

test('item 1: under the switch a visitor never asked about adds no misses to the skill count', () => {
    const answers = [
        { id: 'v1', verdict: 'verify', flags: ['tailgating'] },
        { id: 'v2', verdict: 'verify', flags: ['tailgating'] },
        { id: 'v3', verdict: 'verify', flags: [], sheetless: true }
    ];
    assert.match(weakLine(ON, answers), /\(named 0 of 2\)/);
    assert.match(weakLine(null, answers), /\(named 0 of 3\)/);
});

test('item 1: deskAnswers marks an unanswered sign question as not asked under the switch only', () => {
    const cfg = { items: { v1: { verdict: 'g_v', flags: 'g_f', done: 'g_d' } } };
    const g = { g_v: 'report', g_f: '' };
    const msgs = [visitor('v1')];
    const on = deskAnswers(cfg, g, { scoring: ON }, msgs)[0];
    assert.equal(on.sheetless, true);
    assert.equal(on.unflagged, undefined);
    const off = deskAnswers(cfg, g, {}, msgs)[0];
    assert.equal(off.unflagged, true);
    assert.equal(off.sheetless, undefined);
    // A skipped log ("-") was asked: it stays unflagged either way.
    assert.equal(deskAnswers(cfg, { g_v: 'report', g_f: '-' }, { scoring: ON }, msgs)[0].unflagged, true);
});

// ── item 2: a fair-to-notice tick shows its line on the card and the result, counted neither way ──
const click = (node) => node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
let current = null;
function openSet(set) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const copy = { ...set, confirmPrompt: false };
    const scene = new InboxTriageMinigame(container, { set: copy, stage: set.stage, social: { triageSets: [copy] } });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    return scene;
}
/** Answer each [id, verdict, ticks] in turn; returns the scene (left on the result screen) and the cards. */
function playRows(set, rows) {
    const s = openSet(set);
    const q = (sel) => s.container.querySelector(sel);
    click(q('.tri-start'));
    const cards = {};
    for (const [id, verdict, ticks] of rows) {
        click(q(`.mail-row[data-id="${id}"]`));
        const details = q('.mail-details-toggle[aria-expanded="false"]');
        if (details) click(details);
        click(q(`.tri-verdict[data-verdict="${verdict}"]`));
        for (const c of ticks) {
            const box = q(`input[data-chip="${c}"]`);
            assert.ok(box, `${id} offers ${c}`);
            box.checked = true;
            box.dispatchEvent(new window.Event('change', { bubbles: true }));
        }
        click(q('.tri-confirm'));
        cards[id] = q(`.tri-review-card[data-message-id="${id}"]`).cloneNode(true);
    }
    const next = q('.tri-review .tri-next') || q('.tri-next');
    if (next) click(next);
    assert.ok(q('.tri-result-title'), 'the result screen is showing');
    return { s, cards, q };
}
// A real check row (ca_pre_general_v2_ab, read only): the first message whose truth.fairToNotice has a line.
const preSets = JSON.parse(readFileSync(join(here, '../../scenarios/ca_pre_general_v2_ab/scenario.json.erb'), 'utf8')).social.triageSets;
const fairSet = preSets.find((set) => set.messages.some((m) => m.truth?.fairToNotice));
const fairMsg = fairSet.messages.find((m) => m.truth?.fairToNotice);
const fairId = Object.keys(fairMsg.truth.fairToNotice)[0];
const withScoring = (scoring) => ({ ...fairSet, messages: [fairMsg], scoring: { ...(fairSet.scoring || {}), ...scoring } });

test('item 2: under the switch a fair-to-notice tick shows "Fair to notice:" on the card and the result, and is not a false claim', () => {
    const verdict = fairMsg.truth.isPhish ? 'report' : 'trust';
    const { s, cards, q } = playRows(withScoring(ON), [[fairMsg.id, verdict, [fairId]]]);
    const per = s._scoreOne(fairMsg);
    assert.deepEqual(per.falseClaims, [], 'neither wrong');
    assert.ok(!per.caught.includes(fairId), 'nor right');
    const row = cards[fairMsg.id].querySelector(`.tri-false-flag[data-flag="${fairId}"]`);
    assert.ok(row, 'the card shows the fair line');
    assert.equal(cards[fairMsg.id].querySelectorAll(`.tri-false-flag[data-flag="${fairId}"]`).length, 1);
    assert.match(row.textContent, /^Fair to notice:/);
    assert.ok(row.textContent.includes(fairMsg.truth.fairToNotice[fairId]));
    const item = q(`.tri-item[data-message-id="${fairMsg.id}"] .tri-false-flag[data-flag="${fairId}"]`);
    assert.ok(item, "the result list shows it too");
    assert.match(item.textContent, /^Fair to notice:/);
});

test('item 2: the mark is the same with and without the fair tick under the switch; without the switch it shows once, as before', () => {
    const verdict = fairMsg.truth.isPhish ? 'report' : 'trust';
    const ticked = playRows(withScoring(ON), [[fairMsg.id, verdict, [fairId]]]).s._scoreOne(fairMsg).score;
    const plain = playRows(withScoring(ON), [[fairMsg.id, verdict, []]]).s._scoreOne(fairMsg).score;
    assert.equal(ticked, plain);
    const off = playRows({ ...fairSet, messages: [fairMsg], scoring: { ...(fairSet.scoring || {}), choiceBands: false } }, [[fairMsg.id, verdict, [fairId]]]);
    assert.equal(off.cards[fairMsg.id].querySelectorAll(`.tri-false-flag[data-flag="${fairId}"]`).length, 1);
});

// ── item 3: one count line for real messages reported at Safe ───────────────────────────────────
const realMail = (id, extra = {}) => ({ id, from: { name: 'Sam', address: 'sam@quayholt.example' }, subject: `Real ${id}`, body: 'Lunch at one?',
    truth: { isPhish: false, flags: [], whyFine: { default: 'It is fine.' }, ...extra } });
const phishMail = (id) => ({ id, from: { name: 'IT', address: 'it@quayh0lt.example' }, subject: `Reset ${id}`, body: 'Reset now.',
    truth: { isPhish: true, flags: [], ifTrusted: 'They get your password.' } });
const plainSet = (messages, scoring) => ({ id: 'rr', title: 'Real reports', stage: 'training', scoringProfile: 'awareness', verifyVerdict: true,
    feedbackMode: 'immediate', headerPanel: 'off', glossary: 'closed', outcome: { setGlobalPrefix: 'rr_', passPercent: 60 },
    messages, ...(scoring ? { scoring } : {}) });
const reportsLine = (out) => out.q('.tri-real-reports')?.textContent ?? null;
const noSummary = (messages, scoring) => ({ ...plainSet(messages, scoring), genuineFeedback: false });

test('item 3: under the switch three real messages reported give one count line; one gives the singular', () => {
    const msgs = [realMail('r1'), realMail('r2'), realMail('r3'), phishMail('p1')];
    let out = playRows(noSummary(msgs, ON), [['r1', 'report', []], ['r2', 'report', []], ['r3', 'report', []], ['p1', 'report', []]]);
    assert.equal(reportsLine(out), "You reported 3 real messages. That's safe, but each one takes a colleague's time.");
    out = playRows(noSummary(msgs, ON), [['r1', 'report', []], ['r2', 'trust', []], ['r3', 'trust', []], ['p1', 'report', []]]);
    assert.equal(reportsLine(out), "You reported a real message. That's safe, but it takes a colleague's time to check.");
});

test('item 3: no line for a Report the item scores as Right, for none reported, or without the switch', () => {
    const msgs = [realMail('r1', { verdictPoints: { report: 60 } }), realMail('r2'), phishMail('p1')];
    let out = playRows(noSummary(msgs, ON), [['r1', 'report', []], ['r2', 'trust', []], ['p1', 'report', []]]);
    assert.equal(reportsLine(out), null, 'a Right report is not counted');
    out = playRows(noSummary([realMail('r1'), phishMail('p1')], null), [['r1', 'report', []], ['p1', 'report', []]]);
    assert.equal(reportsLine(out), null, 'off: no line');
});

test('fix 1: no count line when the summary prints its own cost line; without the switch neither changes', () => {
    const msgs = [realMail('r1'), phishMail('p1')];
    const rows = [['r1', 'report', []], ['p1', 'report', []]];
    let out = playRows(plainSet(msgs, ON), rows);
    assert.ok(out.q('.tri-genuine-cost'));
    assert.equal(reportsLine(out), null);
    out = playRows(plainSet(msgs, null), rows);
    assert.ok(out.q('.tri-genuine-cost'));
    assert.equal(reportsLine(out), null);
});

test('fix 2: the noun comes from the reported items only', () => {
    const call = { id: 'c1', kind: 'call', callerId: 'Sam', time: '09:00', transcript: [{ who: 'Caller', text: 'Hi.' }],
        truth: { isPhish: false, flags: [], verdictPoints: { report: 40 }, whyFine: { default: 'It is Sam.' } } };
    const line = (reported, labels) => {
        const set = { ...noSummary([realMail('r1'), ownPush(), call, phishMail('p1')], ON), ...(labels ? { labels } : {}) };
        const s = openSet(set);
        const answers = reported.map((id) => [id, { id, verdict: 'report', flags: [] }]);
        s.answers = new Map(answers);
        return s._realReportsLine();
    };
    assert.match(line(['r1']), /a real message\./);
    assert.match(line(['c1']), /a real call\./);
    assert.match(line(['r1'], { itemNoun: 'request' }), /a real request\./);
    assert.match(line(['r1', 'c1']), /2 real items\./);
    const pushSet = { ...noSummary([ownPush(), realMail('r1'), phishMail('p1')], ON), labels: { itemNoun: 'request' } };
    pushSet.messages[0].truth.verdictPoints = { report: 40 };
    const s = openSet(pushSet);
    s.answers = new Map([['push_own', { id: 'push_own', verdict: 'report', flags: [] }]]);
    assert.match(s._realReportsLine(), /a real sign-in prompt\./);
});

test('fix 3: under the switch a genuine call rung on the caller\'s own number is in the summary as Safe, not as checked', () => {
    const genuineCall = () => ({ ...ownCall(), truth: { isPhish: false, flags: [], whyFine: { default: 'It was Gordon.' } } });
    const s = playEnd(plainSet([genuineCall(), phishMail('p1')], ON), [['c_own', 'verify_callback', 'given'], ['p1', 'report']]);
    assert.match(summaryText(s), /‘[^’]+’ \([^)]+\): .*caller's own/);
    assert.doesNotMatch(summaryText(s), /just as right/);
    const off = playEnd(plainSet([genuineCall(), phishMail('p1')], null), [['c_own', 'verify_callback', 'given'], ['p1', 'report']]);
    assert.doesNotMatch(summaryText(off), /caller's own/);
});

test('fix 4: the default score line says "signs" under the switch, "flags" without, and a set\'s own wins', () => {
    const brief = (scoring, labels) => openSet({ ...plainSet([phishMail('p1')], scoring), stage: 'mission', ...(labels ? { labels } : {}) })
        .container.querySelector('.tri-brief-score').textContent;
    assert.equal(brief(ON), 'Right call is most of the score; naming the signs is the rest.');
    assert.equal(brief(null), 'Right call is most of the score; naming the flags is the rest.');
    assert.equal(brief(ON, { scoreLine: 'Own line.' }), 'Own line.');
});

// ── the result list: a Safe answer is not called the right call ────────────────────────────────
/** Answer each [id, button] in an end-of-round set, ringing the caller's own number where asked; returns the scene. */
function playEnd(set, rows) {
    const s = openSet({ ...set, feedbackMode: 'end' });
    const q = (sel) => s.container.querySelector(sel);
    click(q('.tri-start'));
    for (const [id, action] of rows) {
        click(q(`.mail-row[data-id="${id}"]`));
        click(q(`.tri-verdict[data-action="${action}"]`) || q(`.tri-choice-option[data-action="${action}"]`));
        const confirm = q('.tri-confirm');
        if (confirm) click(confirm);
    }
    // A number rung is saved on the answer (ans.rang), as the review card's button saves it.
    for (const [id, , rang] of rows) if (rang) s.answers.get(id).rang = [rang];
    if (!q('.tri-item-list')) click(q('.tri-next'));
    assert.ok(q('.tri-item-list'), 'the result list is shown');
    return s;
}
const listMark = (s, id) => s.container.querySelector(`.tri-item[data-message-id="${id}"] .tri-item-verdict`).textContent;
const ownCall = () => ({
    id: 'c_own', kind: 'call', callerId: 'Gordon (mobile)', time: '09:20',
    transcript: [{ who: 'Caller', text: 'Ring this mobile.' }],
    callback: { ringMs: 1, options: [
        { id: 'onfile', label: 'Directory', number: 'ext 1', onFile: true },
        { id: 'given', label: 'Caller', number: 'ext 2', onFile: false }
    ] },
    truth: { isPhish: true, flags: [], ifTrusted: 'He gets the reset.' }
});
const ladder = () => ({
    id: 'c_ladder', kind: 'choice', subject: 'Pick the strongest sign-in',
    choice: { prompt: 'Pick the strongest sign-in.', options: [
        { id: 'passkey', label: 'A passkey', verdict: 'report' },
        { id: 'app', label: 'The app', verdict: 'trust' }
    ] },
    truth: { isPhish: true, flags: [], correct: 'report', verdictPoints: { trust: 40 }, ifTrusted: 'A code can be relayed.' }
});
const SAFE = /: safe, not the best call$/;

test('result list: under the switch a Safe Delete, Report, own-number Ring back and choice read "safe, not the best call"', () => {
    const s = playEnd(plainSet([phishMail('p1'), phishMail('p2'), realMail('r1'), ownCall(), ladder()], ON),
        [['p1', 'delete'], ['p2', 'report'], ['r1', 'report'], ['c_own', 'verify_callback', 'given'], ['c_ladder', 'app']]);
    for (const id of ['p1', 'r1', 'c_own', 'c_ladder']) assert.match(listMark(s, id), SAFE, id);
    assert.match(listMark(s, 'p2'), /: right call$/);
});

test('result list: under the switch a Right Report on a genuine item reads "right call"', () => {
    const s = playEnd(plainSet([realMail('r1', { verdictPoints: { report: 60 } }), phishMail('p1')], ON), [['r1', 'report'], ['p1', 'report']]);
    assert.match(listMark(s, 'r1'), /: right call$/);
});

test('result list: without the switch the words are as before', () => {
    const s = playEnd(plainSet([phishMail('p1'), realMail('r1')], null), [['p1', 'report'], ['r1', 'report']]);
    assert.match(listMark(s, 'p1'), /: right call$/);
    assert.match(listMark(s, 'r1'), /: fine to check$/);
});

// ── the round summary: a Safe Delete on a genuine item is not "treated as a fake" ──────────────
const TRUSTED = 'Going the trusted way on a genuine page is safe, only slower.';
const page = (id) => ({ id, kind: 'page', subject: `Update ${id}`, body: 'Relaunch to finish.',
    page: { url: 'about:browser', heading: 'An update is ready', button: 'Relaunch' },
    truth: { isPhish: false, flags: [], verdictPoints: { delete: 40 }, whyFine: { default: 'The browser itself.' } } });
const ownPush = () => ({ id: 'push_own', kind: 'push', time: '09:30', push: { app: 'Authenticator', request: 'Approve?', account: 'a@b.example' },
    truth: { isPhish: false, flags: [], whyFine: { default: 'You started this sign-in.' } } });
const trustedWay = { labels: { verdict: { delete: { label: 'Go the trusted way', past: 'Went the trusted way' } } } };
const summaryText = (s) => s.container.querySelector('.tri-genuine')?.textContent ?? '';
const debriefText = (set, answers) => {
    const r = scoreTriage({ messages: set.messages, answers, profile: 'awareness', scoring: set.scoring });
    const box = document.createElement('div');
    renderDebrief(box, { result: { ...r, answers }, set, folded: true });
    return box;
};
const unanswered = (id, verdict) => ({ id, verdict, flags: [] });

test('round summary: under the switch a genuine page reached the trusted way gets its own line, once', () => {
    const set = { ...plainSet([page('g1'), page('g2'), phishMail('p1')], ON), ...trustedWay };
    const s = playEnd(set, [['g1', 'delete'], ['g2', 'delete'], ['p1', 'report']]);
    const text = summaryText(s);
    assert.equal(text.split(TRUSTED).length - 1, 1, text);
    assert.doesNotMatch(text, /treated as|can be missed|has a cost/);
});

test('round summary: any other Safe Delete on a genuine item uses its own card line', () => {
    const s = playEnd(plainSet([ownPush(), phishMail('p1')], ON), [['push_own', 'deny'], ['p1', 'report']]);
    const text = summaryText(s);
    assert.match(text, /\(Deny\): Safe\. That one was yours, so denying it only means signing in again\./);
    assert.doesNotMatch(text, /treated as|trusted way|has a cost/);
});

test('debrief: under the switch a genuine page reached the trusted way is not treated as a fake', () => {
    const set = { ...plainSet([page('g1'), phishMail('p1')], ON), ...trustedWay };
    const text = debriefText(set, [unanswered('g1', 'delete'), unanswered('p1', 'report')]).querySelector('.aw-genuine').textContent;
    assert.ok(text.includes(TRUSTED), text);
    assert.doesNotMatch(text, /treated as|can be missed|has a cost/);
});

test('round summary: without the switch a Delete on a genuine page reads as before', () => {
    const set = { ...plainSet([page('g1'), phishMail('p1')], null), ...trustedWay };
    const s = playEnd(set, [['g1', 'delete'], ['p1', 'report']]);
    assert.doesNotMatch(summaryText(s), /only slower/);
    assert.match(summaryText(s), /has a cost/);
});

// ── the round summary: a Safe Verify on a genuine item ─────────────────────────────────────────
const SLIP = 'Safe, but slower. Help him report it.';
const slip = () => realMail('s1', { verdictPoints: { report: 60, verify: 40 }, verifyLine: SLIP });

test('round summary and debrief: under the switch a Safe Verify on a genuine item is listed with its verifyLine', () => {
    const set = plainSet([slip(), phishMail('p1')], ON);
    const s = playEnd(set, [['s1', 'verify'], ['p1', 'report']]);
    assert.ok(summaryText(s).includes(`‘Real s1’ (Verify): ${SLIP}`), summaryText(s));
    // The debrief card shows a general line for a genuine Verify, so its summary carries the reason.
    const box = debriefText(set, [unanswered('s1', 'verify'), unanswered('p1', 'report')]);
    assert.ok(box.querySelector('.aw-genuine').textContent.includes(SLIP));
});

// ── M4: a genuine item whose Report is Right is praised, not "reported just in case" ────────────
const rightReport = () => realMail('r1', { verdictPoints: { report: 60 } });

test('round summary and debrief: under the switch a Right Report on a genuine item is praised', () => {
    const set = plainSet([rightReport(), phishMail('p1')], ON);
    const s = playEnd(set, [['r1', 'report'], ['p1', 'report']]);
    const debrief = debriefText(set, [unanswered('r1', 'report'), unanswered('p1', 'report')]).querySelector('.aw-genuine').textContent;
    for (const text of [summaryText(s), debrief]) {
        assert.match(text, /Right call\. You reported this real one: ‘Real r1’\./);
        assert.doesNotMatch(text, /just in case|has a cost/);
    }
});

test('round summary: a Right Report keeps the plain lead when the set splits its trusted leads', () => {
    const genuineCopy = { trustedCheckedLead: 'Checked, then let in.', trustedUncheckedLead: 'Let in unchecked.' };
    const s = playEnd({ ...plainSet([rightReport(), phishMail('p1')], ON), genuineCopy }, [['r1', 'report'], ['p1', 'report']]);
    assert.match(summaryText(s), /Right call\. You reported this real one/);
    assert.doesNotMatch(summaryText(s), /Let in unchecked|Checked, then let in/);
});

// ── M5: a Safe answer on a threat with a sign ticked says the signs count half ──────────────────
const HALF = 'On a safe but not best choice, signs count half.';
const signed = () => ({ ...phishMail('p1'), truth: { isPhish: true, flags: ['lookalike_domain', 'padlock_myth'], ifTrusted: 'They get your password.' } });
const ownScore = { cardScore: 'Points for this one: {score} of 100' };
function scoreLine(msg, scoring, labels, verdict, flags) {
    const r = scoreTriage({ messages: [msg], answers: [{ id: msg.id, verdict, flags }], profile: 'awareness', scoring });
    return messageScoreLine(labels, r.perMessage[0].score,
        { per: r.perMessage[0], kind: 'email', profile: 'awareness', scoring });
}

test('score line: under the switch a Safe answer with a sign ticked says so once, with or without cardScore', () => {
    for (const labels of [null, ownScore]) {
        for (const flags of [['lookalike_domain'], ['urgency']]) {
            const line = scoreLine(signed(), ON, labels, 'delete', flags);
            assert.equal(line.split(HALF).length - 1, 1, line);
        }
    }
    assert.match(scoreLine(signed(), ON, ownScore, 'delete', ['lookalike_domain']), /^Points for this one: \d+ of 100\. On a safe/);
});

test('score line: no half-signs sentence on a genuine item, a Right or Wrong call, no ticks, or without the switch', () => {
    const genuine = realMail('r1');
    for (const labels of [null, ownScore]) {
        assert.ok(!scoreLine(genuine, ON, labels, 'report', ['urgency']).includes(HALF), 'genuine');
        assert.ok(!scoreLine(signed(), ON, labels, 'report', ['lookalike_domain']).includes(HALF), 'Right');
        assert.ok(!scoreLine(signed(), ON, labels, 'trust', ['lookalike_domain']).includes(HALF), 'Wrong');
        assert.ok(!scoreLine(signed(), ON, labels, 'delete', []).includes(HALF), 'no tick');
        assert.ok(!scoreLine(signed(), null, labels, 'delete', ['lookalike_domain']).includes(HALF), 'off');
    }
});
