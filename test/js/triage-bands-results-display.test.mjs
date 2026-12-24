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
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(jsDir, rel), 'utf8'));
}
const { InboxTriageMinigame } = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/inbox-triage-minigame.js')));
const { renderDebrief } = await import(new URL(`${js}episode-runner/debrief-view.js`, root));
const { scoreTriage } = await import(new URL(`${js}inbox-triage/triage-scoring.js`, root));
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
    click(q('.tri-review .tri-next'));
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
