import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

// batch 13 item 6: the no-ticks confirm prompt is on by default now. These tests predate it and
// press Confirm once expecting a lock, so their sets pin it off unless they name it themselves.
const withOneConfirm = (set) => (set && typeof set === 'object' && !('confirmPrompt' in set) ? { ...set, confirmPrompt: false } : set);

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'check-result-sign-notes-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js',
    'utils/global-condition.js', 'utils/parse-literal.js','minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/flip-view.js'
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
const ended = [];
window.MinigameFramework = { currentMinigame: null, endMinigame(success, result) { ended.push({ success, result }); } };
window.gameState = { globalVariables: {} };

const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { scoreTriage, CRITICAL_PENALTY } = await mod('minigames/inbox-triage/triage-scoring.js');
const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
const { renderDebrief } = await mod('minigames/episode-runner/debrief-view.js');

let current = null;
function open(set, params = {}) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    set = withOneConfirm(set);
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
const click = (node) => node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const state = (s) => s.getTestState().triage;
const pick = (s, id) => click($(s, `.mail-row[data-id="${id}"]`));
function act(s, id, action, chips = []) {
    pick(s, id);
    click($(s, `.tri-verdict[data-action="${action}"]`));
    for (const c of chips) { const i = $(s, `input[data-chip="${c}"]`); if (!i) throw new Error(`no chip ${c}`); i.checked = true; i.dispatchEvent(new window.Event('change', { bubbles: true })); }
    click($(s, '.tri-confirm'));
}
const toResult = (s) => { const n = $(s, '.tri-next'); if (n) click(n); };
const num = (s, key) => $(s, `[data-number="${key}"]`)?.textContent;

const realMail = { id: 'real_mail', from: { name: 'Marsh End Eggs', address: 'orders@marshend.example' }, to: 'you@brightwell.example',
    subject: 'Order 4471 confirmed', time: '09:00', body: 'Thanks for the order.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: false, flags: [], whyFine: { default: 'The supplier you order from.' } } };
const phishMail = { id: 'phish_mail', from: { name: 'Tarrowby IT Service Desk', address: 'it-servicedesk@tarrowbey.example' }, to: 'you@brightwell.example',
    subject: 'Scan to keep your sign-in', time: '09:10', body: 'Scan the code before midnight.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: true, flags: ['lookalike_domain', 'urgencyCalibrated'], flagAlternatives: [['lookalike_domain', 'senderTrust']],
        perFlagNote: { lookalike_domain: 'tarrowbey, with an extra e', urgencyCalibrated: 'midnight tonight' } } };
const impostorCall = { id: 'call_imp', kind: 'call', callerId: 'Josh Henley (withheld)', time: '09:30',
    transcript: [{ who: 'Caller', text: 'No time to ring back. The Head of Claims needs this now.' }],
    truth: { isPhish: true, flags: ['vish_callback_pressure', 'borrowed_authority'] } };
const awareSet = (messages, over = {}) => ({
    id: 'r3', title: 'R3', stage: 'training', scoringProfile: 'awareness', verifyVerdict: true, feedbackMode: 'immediate',
    headerPanel: 'collapsed', glossary: 'closed', channelTells: ['lookalike_domain', 'vish_callback_pressure', 'borrowed_authority', 'unrequested_mfa_push', 'reply_to_differs'],
    outcome: { setGlobalPrefix: 'r3_', passPercent: 0 }, messages, ...over
});


// Card 22: a pre/post check's result screen shows the authored per-sign notes (truth.perFlagNote for a
// missed sign, truth.whyFine[id] for a wrongly claimed one) under each item the learner got wrong or
// only partly right, and nothing where no text exists.
// Run with: node --test test/js/check-result-sign-notes.test.mjs
const checkSet = (messages) => awareSet(messages, { stage: 'pre', feedbackMode: 'end', outcome: { setGlobalPrefix: 'triage_{stage}_', passPercent: 0 } });
const signsOf = (s, id) => $(s, `.tri-item[data-message-id="${id}"] .tri-item-signs`);

test('a wrong call on a phish lists the authored note for every sign it missed', () => {
    const s = open(checkSet([phishMail]));
    click($(s, '.tri-start'));
    act(s, 'phish_mail', 'trust');
    click($(s, '.tri-review .tri-next'));
    const rows = [...signsOf(s, 'phish_mail').querySelectorAll('.tri-flag')];
    assert.deepEqual(rows.map((r) => r.dataset.flag), ['lookalike_domain', 'urgencyCalibrated']);
    assert.match(rows[0].textContent, /tarrowbey, with an extra e/);
    assert.match(rows[1].textContent, /midnight tonight/);
    assert.match(rows[0].textContent, /Missed:/);
    assert.ok(rows[0].classList.contains('missed') && !rows[0].classList.contains('tri-flag-soft'));
});

test('a right call that named only some signs is partly right: the unnamed sign gets its note, softly', () => {
    const s = open(checkSet([phishMail]));
    click($(s, '.tri-start'));
    act(s, 'phish_mail', 'report', ['lookalike_domain']);
    click($(s, '.tri-review .tri-next'));
    const rows = [...signsOf(s, 'phish_mail').querySelectorAll('.tri-flag')];
    assert.deepEqual(rows.map((r) => r.dataset.flag), ['urgencyCalibrated']);
    assert.match(rows[0].textContent, /midnight tonight/);
    assert.match(rows[0].textContent, /Also worth noticing:/);
    assert.ok(rows[0].classList.contains('tri-flag-soft'));
});

test('a fully right item gets no list', () => {
    const s = open(checkSet([phishMail]));
    click($(s, '.tri-start'));
    act(s, 'phish_mail', 'report', ['lookalike_domain', 'urgencyCalibrated']);
    click($(s, '.tri-review .tri-next'));
    assert.equal(signsOf(s, 'phish_mail'), null);
    assert.match($(s, '.tri-item').textContent, /right call/);
});

test('an item with no authored sign text gets nothing new, however wrong', () => {
    const s = open(checkSet([impostorCall]));
    click($(s, '.tri-start'));
    act(s, 'call_imp', 'comply');
    click($(s, '.tri-review .tri-next'));
    assert.match($(s, '.tri-item').textContent, /worth another look/);
    assert.equal(signsOf(s, 'call_imp'), null);
    assert.equal($(s, '.tri-item-signs'), null);
});

test('a sign claimed wrongly shows only its own authored whyFine entry, never the generic line', () => {
    const withWhy = { ...realMail, truth: { ...realMail.truth, whyFine: { default: 'The supplier you order from.', lookalike_domain: 'The domain is the supplier\u2019s own.' } } };
    const s = open(checkSet([withWhy]));
    click($(s, '.tri-start'));
    act(s, 'real_mail', 'trust', ['lookalike_domain']);
    click($(s, '.tri-review .tri-next'));
    const rows = [...signsOf(s, 'real_mail').querySelectorAll('.tri-false-flag')];
    assert.equal(rows.length, 1);
    assert.match(rows[0].textContent, /Not a warning sign here:/);
    assert.match(rows[0].textContent, /supplier\u2019s own/);
    assert.doesNotMatch(signsOf(s, 'real_mail').textContent, /The supplier you order from/);
    // the same wrong claim with no whyFine entry for it: nothing
    const bare = open(checkSet([realMail]));
    click($(bare, '.tri-start'));
    act(bare, 'real_mail', 'trust', ['lookalike_domain']);
    click($(bare, '.tri-review .tri-next'));
    assert.equal(signsOf(bare, 'real_mail'), null);
});

test('an immediate-feedback round has no item list, so no sign list either', () => {
    const s = open(awareSet([phishMail]));
    click($(s, '.tri-start'));
    act(s, 'phish_mail', 'trust');
    toResult(s);
    assert.equal($(s, '.tri-item-signs'), null);
});

test('pixel-art UI rule: the sign list adds no border radius and no smooth font', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/inbox-triage-minigame.css'), 'utf8');
    const rule = (css.match(/\.tri-item-signs\s*\{([^}]*)\}/) || [])[1] || '';
    assert.ok(rule, 'the rule exists');
    assert.doesNotMatch(rule, /radius|font-family/);
});

test('a sign note that repeats the item\'s "what made it safe" line is shown once', () => {
    // No whyFine.default: genuineFeedback falls back to the first entry, which is the sign's own note.
    const only = { ...realMail, truth: { ...realMail.truth, whyFine: { lookalike_domain: 'The domain is the supplier’s own.' } } };
    const s = open(checkSet([only]));
    click($(s, '.tri-start'));
    act(s, 'real_mail', 'report', ['lookalike_domain']);
    click($(s, '.tri-review .tri-next'));
    const text = $(s, '.tri-item').textContent;
    assert.equal(text.split('supplier’s own').length - 1, 1, text);
    assert.equal(signsOf(s, 'real_mail'), null);
});

// R22 (owner pick b): a wrong call also shows the notes for the signs the learner did name, since
// the note says what to do about them; a right call lists only the missed ones.
test('R22: a wrong verdict with every sign named still shows each sign\'s note, as caught', () => {
    const s = open(checkSet([phishMail]));
    click($(s, '.tri-start'));
    act(s, 'phish_mail', 'trust', ['lookalike_domain', 'urgencyCalibrated']);
    click($(s, '.tri-review .tri-next'));
    const rows = [...signsOf(s, 'phish_mail').querySelectorAll('.tri-flag')];
    assert.deepEqual(rows.map((r) => r.dataset.flag), ['lookalike_domain', 'urgencyCalibrated']);
    assert.ok(rows.every((r) => r.classList.contains('caught')));
    assert.match(rows[0].textContent, /tarrowbey, with an extra e/);
    assert.match(rows[1].textContent, /midnight tonight/);
});

test('R22: a run with nothing wrong has no sign notes block anywhere', () => {
    const s = open(checkSet([phishMail, realMail]));
    click($(s, '.tri-start'));
    act(s, 'phish_mail', 'report', ['lookalike_domain', 'urgencyCalibrated']);
    act(s, 'real_mail', 'trust');
    click($(s, '.tri-review .tri-next'));
    assert.equal($$(s, '.tri-item-signs').length, 0);
    assert.equal($$(s, '.tri-item').length, 2);
});

// A clue that either of two different signs earns (a padlock, or "press Windows and R"): one tick is
// full marks, but the learner is always told about the one they did not tick.
const padlock = 'The padlock says nothing about who runs the page';
const winr = 'Those keys open a box that runs whatever you paste into it';
const twoSigns = (separate = true) => checkSet([{ ...phishMail, truth: { isPhish: true, flags: ['padlock_myth'], flagAlternatives: [['padlock_myth', 'lookalike_domain']],
    ...(separate ? { alternativesAreSeparateSigns: true } : {}), perFlagNote: { padlock_myth: `${padlock}.`, lookalike_domain: `${winr}.` } } }]);
const twoSignRows = (verdict, chips, separate = true) => {
    const s = open({ ...twoSigns(separate), channelTells: ['padlock_myth', 'lookalike_domain'], flagChips: { padlock_myth: 'Counts on the padlock', lookalike_domain: 'Asks me to press Windows+R' } });
    click($(s, '.tri-start'));
    act(s, 'phish_mail', verdict, chips);
    click($(s, '.tri-review .tri-next'));
    return [...(signsOf(s, 'phish_mail')?.querySelectorAll('.tri-flag') || [])].map((r) => r.textContent.replace(/\s+/g, ' '));
};

test('separate signs: neither ticked, both notes are shown', () => {
    const rows = twoSignRows('trust', []);
    assert.equal(rows.length, 2);
    assert.match(rows[0], new RegExp(`Missed:.*${padlock}`));
    assert.match(rows[1], new RegExp(`Also worth noticing:.*${winr}.*You only need one of the two: this or 'Counts on the padlock'\\.$`));
    assert.doesNotMatch(rows[1], /Missed:/);
});

test('separate signs: one ticked on a right call, the other is still shown', () => {
    const main = twoSignRows('report', ['padlock_myth']);
    assert.equal(main.length, 1);
    assert.match(main[0], new RegExp(`Also worth noticing:.*${winr}.*You only need one of the two: this or 'Counts on the padlock'\\.$`));
    const other = twoSignRows('report', ['lookalike_domain']);
    assert.equal(other.length, 1);
    assert.match(other[0], new RegExp(`Also worth noticing:.*${padlock}.*You only need one of the two: this or 'Asks me to press Windows\\+R'\\.$`));
});

test('separate signs: both ticked, nothing extra; an ordinary either-tick group is unchanged', () => {
    assert.deepEqual(twoSignRows('report', ['padlock_myth', 'lookalike_domain']), []);
    assert.deepEqual(twoSignRows('report', ['padlock_myth'], false), []);
    assert.equal(twoSignRows('trust', [], false).length, 1);
});

test('separate signs: a wrong call names the sign that was ticked, not the main one', () => {
    const rows = twoSignRows('trust', ['lookalike_domain']);
    assert.equal(rows.length, 2);
    assert.match(rows[0], new RegExp(`Caught:.*${winr}`));
    assert.match(rows[1], new RegExp(`Also worth noticing:.*${padlock}`));
});

test('separate signs: a Trust with no sign question names both signs and says nothing about ticks', () => {
    // Both signs sit in truth.flags, as in the general checks.
    const set = checkSet([{ ...phishMail, truth: { isPhish: true, critical: true, flags: ['padlock_myth', 'lookalike_domain'], flagAlternatives: [['padlock_myth', 'lookalike_domain']],
        alternativesAreSeparateSigns: true, perFlagNote: { padlock_myth: `${padlock}.`, lookalike_domain: `${winr}.` } } }]);
    const s = open({ ...set, scoring: { choiceBands: true, falseClaimsCost: true } });
    click($(s, '.tri-start'));
    s._lockSheetless(set.messages[0], 'trust'); // the episodes' Trust: locked at once, no sheet
    click($(s, '.tri-review .tri-next'));
    const rows = [...signsOf(s, 'phish_mail').querySelectorAll('.tri-flag')].map((r) => r.textContent.replace(/\s+/g, ' '));
    assert.equal(rows.length, 2);
    assert.match(rows[0], new RegExp(padlock));
    assert.match(rows[1], new RegExp(winr));
    assert.equal(rows.filter((r) => /What gave them away/.test(r)).length, 1);
    assert.doesNotMatch(rows.join(' '), /You only need one/);
});
