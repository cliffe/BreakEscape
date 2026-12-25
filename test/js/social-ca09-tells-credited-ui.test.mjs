// CA0 R2 m1: the opt-in scoring.tellsCreditedByVerdict flag reaches the learner. triage-scoring.js marks
// perMessage.tellsCredited; inbox-triage-minigame.js (_buildResult) passes it into gameResult.answers; debrief-view.js
// reads answer.tellsCredited so a tell the verdict already credited is drawn "Spotted", not "Look for".
// Without the option nothing changes. social-ca09-push-credit.test.mjs covers scoring only.
// Run with: node --test test/js/social-ca09-tells-credited-ui.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca09-tells-credited-'));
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
const { renderDebrief } = await mod('minigames/episode-runner/debrief-view.js');

const phish = { id: 'ph', from: { name: 'Tarrowby IT', address: 'it@tarrowbey.example' }, to: 'you@brightwell.example',
    subject: 'Scan to keep your sign-in', time: '09:10', body: 'Scan the code.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: true, flags: ['lookalike_domain'], perFlagNote: { lookalike_domain: 'extra e' } } };
const real = { id: 'colleague', from: { name: 'Priya Shah', address: 'priya@brightwell.example' }, to: 'you@brightwell.example',
    subject: 'Quick favour', time: '09:00', body: 'Can you send the file?', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: false, flags: [], whyFine: { default: 'A genuine colleague.' } } };
const mkSet = (scoring) => ({
    id: 'tcv', title: 'T', stage: 'training', scoringProfile: 'awareness', verifyVerdict: true, feedbackMode: 'immediate',
    headerPanel: 'off', glossary: 'closed', confirmPrompt: false, ...(scoring ? { scoring } : {}),
    outcome: { setGlobalPrefix: 'tcv_', passPercent: 0 }, messages: [phish, real]
});
let current = null;
function open(set) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new InboxTriageMinigame(container, { set, social: { triageSets: [set] }, episodeTrims: true, foldResult: true, debriefFollows: true });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init(); scene.start();
    current = scene;
    return scene;
}
const $ = (s, q) => s.container.querySelector(q);
const click = (n) => n.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const pick = (s, id) => click($(s, `.mail-row[data-id="${id}"]`));
function play(set) {
    const s = open(set);
    click($(s, '.tri-start'));
    pick(s, 'ph');
    click($(s, '.tri-verdict[data-verdict="report"]'));
    for (let i = 0; i < 3 && $(s, '.tri-confirm'); i++) click($(s, '.tri-confirm'));
    click($(s, '.tri-next'));
    pick(s, 'colleague');
    click($(s, '.tri-verdict[data-verdict="trust"]'));
    for (let i = 0; i < 3 && $(s, '.tri-confirm'); i++) click($(s, '.tri-confirm'));
    click($(s, '.tri-next'));
    return s;
}
const debriefRows = (set, result) => {
    const c = document.createElement('div');
    renderDebrief(c, { result, set, folded: true, bandHeadline: 'x' });
    return { caught: c.querySelectorAll('[data-message-id="ph"] .aw-flag-caught').length, missed: c.querySelectorAll('[data-message-id="ph"] .aw-flag-missed').length };
};

test('minigame passes tellsCredited into gameResult.answers only when the option credits the kind', () => {
    const on = play(mkSet({ tellsCreditedByVerdict: ['email'] }));
    const aOn = on.gameResult.answers.find((a) => a.id === 'ph');
    assert.deepEqual(aOn.flags, [], 'the learner ticked nothing');
    assert.equal(aOn.tellsCredited, true);
    assert.equal(on.gameResult.answers.find((a) => a.id === 'colleague').tellsCredited, undefined, 'a real message is never credited');
    const off = play(mkSet(null));
    assert.equal(off.gameResult.answers.find((a) => a.id === 'ph').tellsCredited, undefined, 'no option: no field');
});

test('debrief: a credited right call earns no card (full marks), so no tell is listed as missed', () => {
    const on = mkSet({ tellsCreditedByVerdict: ['email'] });
    const r = debriefRows(on, play(on).gameResult);
    assert.deepEqual(r, { caught: 0, missed: 0 });
    const c = document.createElement('div');
    renderDebrief(c, { result: play(on).gameResult, set: on, folded: true, bandHeadline: 'x' });
    assert.equal(c.querySelector('[data-message-id="ph"]'), null);
});

test('debrief-view reads answer.tellsCredited: a card that still draws keeps the tell in the caught group', () => {
    const set = mkSet(null);
    const res = (extra) => ({ answers: [{ id: 'ph', isPhish: true, verdict: 'report', flags: [], score: 80, ...extra }], percent: 80, phishTotal: 1, phishCaught: 1, reportRate: 1 });
    assert.deepEqual(debriefRows(set, res({ tellsCredited: true })), { caught: 1, missed: 0 });
    assert.deepEqual(debriefRows(set, res({ tellsCredited: false })), { caught: 0, missed: 1 });
    assert.deepEqual(debriefRows(set, res({})), { caught: 0, missed: 1 });
});

// CA 6B #2: a sign the verdict credited but the player did not tick must not read "Spotted:" (it claimed
// the player named a sign they never ticked). It reads neutrally, like the emails' un-ticked soft rows.
test('debrief-view: a credited, un-ticked tell reads "Also worth noticing:", not "Spotted:"', () => {
    const set = mkSet(null);
    const render = (answer) => {
        const c = document.createElement('div');
        renderDebrief(c, { result: { answers: [answer], percent: 80, phishTotal: 1, phishCaught: 1, reportRate: 1 }, set, folded: true, bandHeadline: 'x' });
        const row = c.querySelector('[data-message-id="ph"] .aw-flag-caught');
        return row ? { word: row.querySelector('.aw-flag-word').textContent.trim(), soft: row.classList.contains('aw-flag-soft') } : null;
    };
    // credited by the verdict, nothing ticked: neutral note, marked soft.
    assert.deepEqual(render({ id: 'ph', isPhish: true, verdict: 'report', flags: [], score: 80, tellsCredited: true }),
        { word: 'Also worth noticing:', soft: true });
    // the player actually ticked the sign: still "Spotted:", not soft.
    assert.deepEqual(render({ id: 'ph', isPhish: true, verdict: 'report', flags: ['lookalike_domain'], score: 80, tellsCredited: true }),
        { word: 'Spotted:', soft: false });
});
