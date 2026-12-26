// Cyber Aware checks where a wrong tick costs marks (scoring.falseClaimsCost): the brief says so,
// and the per-item score line says how the figure was made up, including missed signs, and keeps
// the Delete half-marks sentence only where it is still true. Copy only: no marks change.
// Run with: node test/js/ca-wrong-tick-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = mkdtempSync(join(tmpdir(), 'ca-wrong-tick-lines-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
cpSync(join(root, 'public/break_escape/js'), dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
window.gameState = { globalVariables: {} };

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { messageScoreLine, fairTickCount } = await load('minigames/inbox-triage/triage-flags.js');
const { scoreTriage, verdictRow } = await load('minigames/inbox-triage/triage-scoring.js');
const { InboxTriageMinigame } = await load('minigames/inbox-triage/inbox-triage-minigame.js');

const COSTS = { falseClaimsCost: true };
const TICKS = 'Tick only the signs you can see: each wrong tick costs marks.';
const phish = { id: 'p', truth: { isPhish: true, flags: ['lookalike_domain', 'padlock_myth'] } };
const real = { id: 'r', truth: { isPhish: false, flags: [] } };
const line = (msg, verdict, flags, { review = false, scoring = COSTS } = {}) => {
    const per = scoreTriage({ messages: [msg], answers: [{ id: msg.id, verdict, flags }], profile: 'awareness', scoring }).perMessage[0];
    const detail = { per, kind: 'email', profile: 'awareness', scoring, fairTicks: fairTickCount(msg.truth, per),
        ...(review ? { explainDelete: true, row: verdictRow(msg.truth, 'email', 'awareness', scoring) } : {}) };
    return messageScoreLine(null, per.score, detail);
};
const WRONG = 'urgencyCalibrated';

test('missed signs, no wrong tick', () => {
    assert.equal(line(phish, 'report', ['lookalike_domain']),
        'Score for this message: 80 of 100. The right choice earns 60; the other 40 is for ticking its signs, and you spotted 1 of its 2.');
});

test('a wrong tick on a scam and on a real message', () => {
    assert.equal(line(phish, 'report', ['lookalike_domain', 'padlock_myth', WRONG]),
        "Score for this message: 80 of 100. The right choice earns 60; the other 40 is for ticking its signs. You spotted 2 of its 2 and ticked 1 that wasn't there, so your signs scored 20 of 40.");
    assert.equal(line(real, 'trust', [WRONG]),
        "Score for this message: 80 of 100. The right choice earns 60. You ticked 1 sign that wasn't there, so your signs scored 20 of 40.");
    assert.equal(line(real, 'trust', [WRONG, 'lookalike_domain']),
        "Score for this message: 60 of 100. The right choice earns 60. You ticked 2 signs that weren't there, so your signs scored 0 of 40.");
});

test('a fair-to-notice tick costs the same but reads "counts as wrong here", apart from one that was not there', () => {
    const fair = (msg, ...ids) => ({ ...msg, truth: { ...msg.truth, fairToNotice: Object.fromEntries(ids.map((id) => [id, 'It is there.'])) } });
    const OTHER = 'reply_to_differs';
    const says = (msg, verdict, flags, opts, was, now) => {
        const before = line(msg, verdict, flags, opts);
        const after = line(fair(msg, WRONG, 'senderTrust'), verdict, flags, opts);
        assert.ok(before.includes(was), before);
        assert.equal(after, before.replace(was, now));
    };
    const both = ['lookalike_domain', 'padlock_myth'];
    says(phish, 'report', [...both, WRONG], {}, "ticked 1 that wasn't there", "ticked 1 that counts as wrong here");
    says(phish, 'report', [...both, WRONG, 'senderTrust'], {}, "ticked 2 that weren't there", "ticked 2 that count as wrong here");
    says(phish, 'report', [...both, WRONG, OTHER], {}, "ticked 2 that weren't there", "ticked 1 that counts as wrong here and 1 that wasn't there");
    says(real, 'trust', [WRONG], {}, "1 sign that wasn't there", "1 sign that counts as wrong here");
    says(real, 'trust', [WRONG, 'senderTrust', OTHER], {}, "3 signs that weren't there", "2 signs that count as wrong here and 1 that wasn't there");
    says(real, 'trust', [OTHER], {}, "1 sign that wasn't there", "1 sign that wasn't there");
    says(real, 'delete', [WRONG], {}, "1 sign that wasn't there", "1 sign that counts as wrong here");
    says(real, 'delete', [WRONG], { review: true }, "1 sign that wasn't there", "1 sign that counts as wrong here");
    says(phish, 'delete', ['lookalike_domain', WRONG], { review: true }, "1 sign that wasn't there", "1 sign that counts as wrong here");
});

test('a wrong choice with a wrong tick says both parts; without one it stays plain', () => {
    assert.equal(line(real, 'delete', [WRONG]),
        "Score for this message: 50 of 100. That is 30 of 60 for the choice and 20 of 40 for signs. You ticked 1 sign that wasn't there.");
    assert.equal(line(phish, 'trust', []), 'Score for this message: 0 of 100');
});

test('full marks say nothing more', () => {
    assert.equal(line(real, 'trust', []), 'Score for this message: 100 of 100');
    assert.equal(line(phish, 'report', ['lookalike_domain', 'padlock_myth']), 'Score for this message: 100 of 100');
});

test('Delete on the review card: half marks, and the real-item signs claim only as it is true', () => {
    const review = { review: true };
    assert.equal(line(phish, 'delete', [], review),
        'Score for this message: 30 of 100. Deleting it earns half the marks for the choice (30 of 60).');
    assert.equal(line(phish, 'delete', ['lookalike_domain', WRONG], review),
        "Score for this message: 30 of 100. Deleting it earns half the marks for the choice (30 of 60). You ticked 1 sign that wasn't there, so your signs scored 0 of 40.");
    assert.equal(line(real, 'delete', [], review),
        "Score for this message: 70 of 100. Deleting a real one earns half the marks for the choice (30 of 60), plus the full 40 for signs, as you made no wrong ticks.");
    assert.equal(line(real, 'delete', [WRONG], review),
        "Score for this message: 50 of 100. Deleting a real one earns half the marks for the choice (30 of 60). You ticked 1 sign that wasn't there, so your signs scored 20 of 40.");
    assert.doesNotMatch(line(real, 'delete', [], review), /every real one/);
    assert.match(line(real, 'delete', [], { review: true, scoring: null }), /every real one gets for signs\.$/);
    // A Delete that is not half of the best choice is not called half.
    assert.equal(line({ id: 'r', truth: { isPhish: false, flags: [], verdictPoints: { delete: 0 } } }, 'delete', [], review),
        'Score for this message: 40 of 100');
});

test('the brief says wrong ticks cost marks wherever an awareness set has that rule, and nowhere else', () => {
    let current = null;
    const brief = (set, social) => {
        current?.cleanup();
        document.body.innerHTML = '';
        const container = document.createElement('div');
        document.body.appendChild(container);
        current = new InboxTriageMinigame(container, { set, social });
        current._sceneType = 'inbox-triage';
        window.MinigameFramework.currentMinigame = current;
        current.init();
        current.start();
        return current.container.querySelector('.tri-brief-ticks')?.textContent ?? null;
    };
    let n = 0;
    for (const role of ['data_conduct', 'executive', 'finance', 'general_v2', 'helpdesk', 'hr', 'mobile']) {
        for (const stage of ['pre', 'post']) for (const half of ['ab', 'ba']) {
            const name = `ca_${stage}_${role}_${half}`;
            const j = JSON.parse(readFileSync(join(root, `scenarios/${name}/scenario.json.erb`), 'utf8'));
            for (const set of j.social.triageSets) { assert.equal(brief(set, j.social), TICKS, name); n += 1; }
        }
    }
    assert.equal(n, 28);
    const base = { id: 'x', scoringProfile: 'awareness', outcome: { setGlobalPrefix: 'x_' }, messages: [] };
    assert.equal(brief({ ...base, stage: 'pre', compactBrief: true, scoring: COSTS }, {}), TICKS);
    assert.equal(brief({ ...base, stage: 'pre' }, {}), null);
    assert.equal(brief({ ...base, stage: 'mission', scoring: COSTS }, {}), TICKS);
    assert.equal(brief({ ...base, stage: 'mission' }, {}), null);
    assert.equal(brief({ ...base, stage: 'pre', scoringProfile: 'analyst', scoring: COSTS }, {}), null);
});
