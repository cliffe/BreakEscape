// Cyber Aware check screens (owner list 23 Dec, points 4, 5 and 7): the checks are named as on
// Hacktivity ("Starting check", "Final check"), a header note reads "Sender details", a real item
// the learner reported reads "fine to check" beside "It was real", and the "Verdict locked" line
// clears when the review opens. Copy only: no marks change. Analyst sets (lab_social_engineering)
// keep the old words.
// Run with: node test/js/ca-check-screens.test.mjs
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
const dir = mkdtempSync(join(tmpdir(), 'ca-check-screens-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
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
const { InboxTriageMinigame } = await load('minigames/inbox-triage/inbox-triage-minigame.js');

const phish = (id, extra = {}) => ({
    id, from: { name: 'IT', address: 'it@examp1e-it.example' }, to: 'you@example.example', subject: `Phish ${id}`, time: '09:00',
    body: 'Update now.', truth: { isPhish: true, flags: ['senderTrust', 'linkCredible'], headerNote: 'SPF failed for examp1e-it.example.', ...extra }
});
const real = (id) => ({
    id, from: { name: 'Sam', address: 'sam@example.example' }, to: 'you@example.example', subject: `Survey ${id}`, time: '09:05',
    body: 'Hello.', truth: { isPhish: false, flags: [], whyFine: { default: 'It comes from the usual address.' } }
});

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
const $ = (s, q) => s.container.querySelector(q);
const $$ = (s, q) => [...s.container.querySelectorAll(q)];
function verdict(s, id, v, chips = []) {
    $(s, `.mail-row[data-id="${id}"]`).click();
    $(s, `.tri-verdict[data-verdict="${v}"]`).click();
    for (const c of chips) { const i = $(s, `input[data-chip="${c}"]`); i.checked = true; i.dispatchEvent(new window.Event('change', { bubbles: true })); }
    $(s, '.tri-confirm').click();
}
const checkSet = (over = {}) => ({
    id: 'chk', title: 'Check', stage: 'pre', scoringProfile: 'awareness', feedbackMode: 'end', headerPanel: 'open',
    outcome: { setGlobalPrefix: 'chk_', passPercent: 0 }, messages: [phish('p1'), real('r1')], ...over
});
// Play the check: the phish reported with one sign, the real survey reported.
function play(s) {
    $(s, '.tri-start').click();
    verdict(s, 'p1', 'report', ['senderTrust']);
    assert.match($(s, '.tri-live').textContent, /^Verdict locked: /, 'the lock line shows during the sort');
    verdict(s, 'r1', 'report');
    assert.equal(s.step, 'review');
}

test('point 4: the checks are named as on Hacktivity, and the pre result points to the final check', () => {
    assert.match($(open(checkSet()), '.tri-brief-title').textContent, /^Starting check: 2 /);
    assert.match($(open(checkSet({ stage: 'post' })), '.tri-brief-title').textContent, /^Final check: 2 /);
    assert.doesNotMatch(document.body.textContent, /assessment/i);
    const s = open(checkSet());
    play(s);
    $(s, '.tri-next').click();
    assert.equal($(s, '.tri-come-back').textContent, 'Come back for the final check after your training.');
});

test('point 4: the header note reads "Sender details" in a Cyber Aware review; an analyst set keeps "Header note"', () => {
    const s = open(checkSet());
    play(s);
    assert.deepEqual($$(s, '.tri-header-note').map((n) => n.textContent), ['Sender details: SPF failed for examp1e-it.example.']);
    const a = open(checkSet({ scoringProfile: 'analyst' }));
    play(a);
    assert.deepEqual($$(a, '.tri-header-note').map((n) => n.textContent), ['Header note: SPF failed for examp1e-it.example.']);
});

test('point 7: a reported real item reads "fine to check" beside "It was real"; the marks are unchanged', () => {
    const s = open(checkSet());
    play(s);
    const r1 = () => s.messages.find((m) => m.id === 'r1');
    const before = s._scoreOne(r1()).score;
    $(s, '.tri-next').click();
    const li = $(s, '.tri-item[data-message-id="r1"]');
    assert.equal(li.querySelector('.tri-item-verdict').textContent, ' · Report: fine to check');
    assert.match(li.textContent, /It was real\. What made it safe: It comes from the usual address\./);
    assert.ok(li.classList.contains('right'), 'still marked with a tick');
    assert.equal(s._scoreOne(r1()).score, before);
    assert.equal($(s, '.tri-item[data-message-id="p1"] .tri-item-verdict').textContent, ' · Report: right call', 'a phish keeps "right call"');
    // An analyst set never shows "fine to check".
    const a = open(checkSet({ scoringProfile: 'analyst' }));
    play(a);
    $(a, '.tri-next').click();
    assert.doesNotMatch($(a, '.tri-result').textContent, /fine to check/);
});

test('point 7: the "Verdict locked" line clears when the review opens (Cyber Aware only)', () => {
    const s = open(checkSet());
    play(s);
    assert.equal($(s, '.tri-live').textContent, '');
    const a = open(checkSet({ scoringProfile: 'analyst' }));
    play(a);
    assert.match($(a, '.tri-live').textContent, /^Verdict locked: /, 'an analyst set is unchanged');
});

test('one Start screen: opened without the check card, the brief says the answers are recorded and keeps the marks line', () => {
    const s = open(checkSet(), { answersRecorded: true });
    assert.equal($$(s, 'button.tri-start').length, 1);
    assert.match($(s, '.tri-brief-restart').textContent, /^Your answers are recorded\. Closing or reloading/);
    assert.match($(s, '.tri-brief-score').textContent, /60 for the right choice and 40 for the signs/);
    assert.match($(open(checkSet(), { answersRecorded: true, onProgress: () => {} }), '.tri-brief-restart').textContent, /^Your answers are recorded and saved as you go/);
    assert.doesNotMatch($(open(checkSet()), '.tri-brief-restart').textContent, /recorded/);
});
