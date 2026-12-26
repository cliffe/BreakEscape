// CA minors 6B, shared display fixes in the awareness debrief (display wording only: no mark,
// point, band or saved state changes). Each test drives the real render path: the inbox triage
// minigame for the review card and debrief-view.js renderDebrief for the debrief.
//   #3 the debrief names a sign with the tick-box label the review card used (episode trims only).
//   #4 two items with the same title (ca04: two voicemails from one name) are told apart by time.
//   #5 the team line says only a report kept a phish from colleagues; a check kept it from the learner.
//   #6 "You complied with this real one"; skill names quoted where they sit mid-sentence.
// Run with: node test/js/ca-minors6b-debrief-display.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-minors6b-'));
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
    'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/flip-view.js'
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

const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
const { renderDebrief, teamLine } = await mod('minigames/episode-runner/debrief-view.js');
const { chipLabel, redFlagString } = await mod('minigames/inbox-triage/triage-flags.js');

const phish = { id: 'ph', from: { name: 'Tarrowby IT', address: 'it@tarrowbey.example' }, to: 'you@brightwell.example',
    subject: 'Scan to keep your sign-in', time: '09:10', body: 'Scan the code today.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: true, flags: ['lookalike_domain', 'urgencyCalibrated'],
        perFlagNote: { lookalike_domain: 'tarrowbey, with an extra e', urgencyCalibrated: 'it says today or lose access' } } };
const real = { id: 'colleague', from: { name: 'Priya Shah', address: 'priya@brightwell.example' }, to: 'you@brightwell.example',
    subject: 'Quick favour', time: '09:00', body: 'Can you send the file?', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: false, flags: [], whyFine: { default: 'A genuine colleague.' } } };
const mkSet = (extra = {}) => ({
    id: 'm6b', title: 'T', stage: 'training', scoringProfile: 'awareness', verifyVerdict: true, feedbackMode: 'immediate',
    headerPanel: 'off', glossary: 'closed', confirmPrompt: false,
    outcome: { setGlobalPrefix: 'm6b_', passPercent: 0 }, messages: [phish, real], ...extra
});

let current = null;
function open(set, trims) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new InboxTriageMinigame(container, { set, social: { triageSets: [set] }, episodeTrims: trims, foldResult: true, debriefFollows: true });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init(); scene.start();
    current = scene;
    return scene;
}
const $ = (s, q) => s.container.querySelector(q);
const $$ = (s, q) => [...s.container.querySelectorAll(q)];
const click = (n) => n.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
function act(s, id, verdict, chips = []) {
    click($(s, `.mail-row[data-id="${id}"]`));
    click($(s, `.tri-verdict[data-verdict="${verdict}"]`));
    for (const c of chips) { const i = $(s, `input[data-chip="${c}"]`); i.checked = true; i.dispatchEvent(new window.Event('change', { bubbles: true })); }
    for (let i = 0; i < 3 && $(s, '.tri-confirm'); i++) click($(s, '.tri-confirm'));
}
const rowTexts = (nodes) => Object.fromEntries(nodes.map((li) => [li.dataset.flag, li.querySelector('.tri-flag-text, .aw-flag-text').textContent]));

// Plays the phish (Report, one sign ticked) and the real one, keeping the phish's review-card rows.
function play(set, trims) {
    const s = open(set, trims);
    click($(s, '.tri-start'));
    act(s, 'ph', 'report', ['urgencyCalibrated']);
    const card = rowTexts($$(s, '.tri-flag[data-flag]'));
    click($(s, '.tri-next'));
    act(s, 'colleague', 'trust');
    click($(s, '.tri-next'));
    if (!s.gameResult && $(s, '.tri-finish')) click($(s, '.tri-finish')); // no trims: the result card's Finish
    return { card, result: s.gameResult };
}
function debrief(set, result, extra = {}) {
    const c = document.createElement('div');
    renderDebrief(c, { result, set, folded: true, bandHeadline: 'x', ...extra });
    return c;
}

test('#3: under the episode trims the debrief names each sign with the label the review card used', () => {
    const set = mkSet();
    const { card, result } = play(set, true);
    assert.equal(card.urgencyCalibrated, `${chipLabel(set, 'urgencyCalibrated')}. it says today or lose access.`, 'card: tick-box label and note');
    const rows = rowTexts([...debrief(set, result, { episodeTrims: true }).querySelectorAll('[data-message-id="ph"] .aw-flag[data-flag]')]);
    assert.equal(rows.urgencyCalibrated, card.urgencyCalibrated, 'the ticked sign reads the same in the debrief');
    assert.equal(rows.lookalike_domain, card.lookalike_domain, 'the missed sign reads the same in the debrief');
    assert.doesNotMatch(rows.urgencyCalibrated, new RegExp(redFlagString('urgencyCalibrated', phish, set).slice(0, 20)));
});

test('#3: without the trims (other hosts, the default) the debrief keeps the red-flag sentence, as the card does', () => {
    const set = mkSet();
    const { card, result } = play(set, false);
    const sentence = `${redFlagString('urgencyCalibrated', phish, set)} (it says today or lose access)`;
    assert.equal(card.urgencyCalibrated, sentence);
    const rows = rowTexts([...debrief(set, result).querySelectorAll('[data-message-id="ph"] .aw-flag[data-flag]')]);
    assert.equal(rows.urgencyCalibrated, sentence);
});

// #4: ca04 has a real and a fake voicemail, both from "Catherine Merrin"; the debrief named both alike.
const vmFake = { id: 'vm_fake', kind: 'voicemail', callerId: 'Catherine Merrin', time: '09:40', body: 'Pay the speaker fee today.',
    truth: { isPhish: true, flags: ['urgencyCalibrated'], perFlagNote: { urgencyCalibrated: 'today' } } };
const vmReal = { id: 'vm_real', kind: 'voicemail', callerId: 'Catherine Merrin', time: '11:05', body: 'Running late, see you at two.',
    truth: { isPhish: false, flags: [], whyFine: { default: 'She asks for nothing.' } } };
const vmSet = () => mkSet({ messages: [vmFake, vmReal] });
const vmResult = { answers: [
    { id: 'vm_fake', isPhish: true, verdict: 'trust', flags: [], score: 0 },
    { id: 'vm_real', isPhish: false, verdict: 'trust', flags: [], score: 100 }
], percent: 50, phishTotal: 1, phishCaught: 0, reportRate: 0 };

test('#4: under the episode trims two items from one name are told apart by their time', () => {
    const c = debrief(vmSet(), vmResult, { episodeTrims: true });
    assert.equal(c.querySelector('[data-message-id="vm_fake"] .aw-card-title').textContent, 'Catherine Merrin (09:40)');
    const genuine = c.querySelector('.aw-genuine-trusted')?.textContent || '';
    assert.match(genuine, /Catherine Merrin \(11:05\)/, genuine);
});

test('#4: a title no other item shares, and every render without the trims (the checks), is unchanged', () => {
    const c = debrief(vmSet(), vmResult);
    assert.equal(c.querySelector('[data-message-id="vm_fake"] .aw-card-title').textContent, 'Catherine Merrin');
    assert.doesNotMatch(c.querySelector('.aw-genuine-trusted')?.textContent || '', /\(11:05\)/);
    const one = debrief(mkSet({ messages: [vmFake] }), { ...vmResult, answers: [vmResult.answers[0]] }, { episodeTrims: true });
    assert.equal(one.querySelector('[data-message-id="vm_fake"] .aw-card-title').textContent, 'Catherine Merrin');
});

// #5: ca04 defend / ca07: "Your reports and checks ... kept 2 phish away from the rest of your team"
// when one was only checked. Only a report reaches the security team; a check protects the learner.
const teamText = (reportCount, phishVerified, extra = {}) => {
    const answers = [{ id: 'ph', isPhish: true, verdict: reportCount ? 'report' : 'verify', flags: ['lookalike_domain', 'urgencyCalibrated'], score: 100 }];
    const c = debrief(mkSet(), { answers, percent: 100, phishTotal: reportCount + phishVerified, phishCaught: reportCount + phishVerified,
        reportCount, phishVerified, reportRate: 1 }, { teamSize: 40, ...extra });
    return c.querySelector('.aw-team')?.textContent;
};

test('#5: under the episode trims the team line is true for what the learner did', () => {
    assert.equal(teamText(1, 1, { episodeTrims: true }),
        'Your reports this round kept one phish away from the 40 people on your team, and you checked one more before acting.');
    assert.equal(teamText(2, 0, { episodeTrims: true }), 'Your reports this round kept 2 phish away from the 40 people on your team.');
    assert.equal(teamText(0, 1, { episodeTrims: true }),
        'You checked one phish before acting on it this round, so it did not catch you out. Reporting it as well warns the 40 people on your team.');
    assert.equal(teamLine(3, null, null, true, { reported: 1, checked: 2 }),
        'You reported one phish this round, which warns IT and helps protect the rest of your team, and you checked 2 more before acting.');
    assert.equal(teamLine(2, null, null, false, { reported: 0, checked: 2 }),
        'You checked 2 phish before acting on them this round, so they did not catch you out. Reporting them as well warns the rest of your team.');
});

test('#5: without the trims (the checks), a split that does not add up, or a template, the wording is as before', () => {
    assert.equal(teamText(1, 1), 'Your reports and checks this round kept 2 phish away from the 40 people on your team.');
    assert.equal(teamLine(2, 40, null, false, { reported: 1, checked: 0 }), 'Your reports and checks this round kept 2 phish away from the 40 people on your team.');
    assert.equal(teamLine(2, 40, 'Thanks: {n} stopped.', false, { reported: 1, checked: 1 }), 'Thanks: 2 stopped.');
    assert.equal(teamLine(1, 40), 'Your reports and checks this round kept one phish away from the 40 people on your team.');
});

// #6 (ca13 defend): "You complied this real one: 'Adaeze Okafor'." A call's Comply needs "with".
test('#6: a genuine caller complied with reads "You complied with this real one"', () => {
    const call = { id: 'call_real', kind: 'call', callerId: 'Adaeze Okafor', time: '10:00', transcript: 'Can you join the two o\'clock?',
        truth: { isPhish: false, flags: [], verdictPoints: { trust: 100 }, whyFine: { default: 'She asks for nothing.' } } }; // Comply is full marks here, as in ca13
    const set = mkSet({ messages: [phish, call] });
    const c = debrief(set, { answers: [
        { id: 'ph', isPhish: true, verdict: 'trust', flags: [], score: 0 },
        { id: 'call_real', isPhish: false, verdict: 'trust', action: 'comply', flags: [], score: 100 }
    ], percent: 50, phishTotal: 1, phishCaught: 0, reportRate: 0 });
    const text = c.querySelector('.aw-genuine-trusted')?.textContent || '';
    assert.match(text, /You complied with this real one: ‘Adaeze Okafor’/, text);
    assert.doesNotMatch(text, /complied this/);
});

// #6 (ca20 defend, ca09 defend): "The signs most often missed: Sign-in approval requests and Greeting
// (spotted 0 of 1 each)": capitalised names mid-sentence. Each name is quoted as a label.
test('#6: the weakest-sign line quotes each name in Cyber Aware; the analyst line is unchanged', () => {
    const run = (scoringProfile) => {
        const set = mkSet({ scoringProfile });
        const c = debrief(set, { answers: [{ id: 'ph', isPhish: true, verdict: 'trust', flags: ['none'], none: true, score: 0 }],
            percent: 0, phishTotal: 1, phishCaught: 0, reportRate: 0, flagRecall: { caught: 0 },
            perFactor: { lookalike_domain: { caught: 0, missed: 1 }, urgencyCalibrated: { caught: 0, missed: 1 } } });
        return c.querySelector('.aw-weakest')?.textContent || '';
    };
    assert.match(run('awareness'), /: ‘Look-alike domains’ and ‘Pressure’ \(spotted 0 of 1 each\)/);
    assert.match(run('analyst'), /: Look-alike domains and Pressure \(spotted 0 of 1 each\)/);
});

// T6-5, T6-10: on the choice bands the line uses the tick-box words; an authored name still wins.
test('the weakest-sign line uses the tick-box words on the choice bands', async () => {
    const { skillName } = await import('../../public/break_escape/js/minigames/inbox-triage/triage-flags.js');
    const on = { scoringProfile: 'awareness', scoring: { choiceBands: true } };
    assert.equal(skillName('addressedTo', on), "It doesn't use my name");
    assert.equal(skillName('vish_callback_pressure', on), 'Caller discourages you from calling back the official number');
    assert.equal(skillName('addressedTo', { ...on, flagChips: { addressedTo: 'No name on it.' } }), 'No name on it');
    assert.equal(skillName('addressedTo', { ...on, skillNames: { addressedTo: 'Own name' } }), 'Own name');
    assert.equal(skillName('addressedTo', { ...on, scoringProfile: 'analyst' }), 'Greeting');
    assert.equal(skillName('addressedTo', { scoringProfile: 'awareness' }), 'Greeting');
    assert.equal(skillName('local_tell', on), 'local_tell');
});
