// Sheet marker view (caepfix ca11): the real scene in jsdom through the minigame framework, both modes.
// Run with: node test/js/social-sheet-marker-view.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-sheet-marker-view-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/sheet-marker/sheet-marker-minigame.js', 'minigames/sheet-marker/sheet-marker-model.js',
    'minigames/sheet-marker/sheet-marker-defaults.js', 'systems/global-writer.js', 'utils/npc-headshot.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {}; const realErr = console.error;
console.warn = () => {};
const errors = [];
console.error = (...a) => errors.push(a.map(String).join(' '));
window.eventDispatcher = { emit() {} };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};

// The ca11 copy (title, plan, steps, hints) is scenario data: the tests that read it take it from the scenario file.
const CA11 = JSON.parse(readFileSync(join(here, '../../scenarios/ca11_misdirected_data/scenario.json.erb'), 'utf8')).social.awarenessEpisode.play.params.taker;
const ca11 = (over = {}) => ({ ...CA11, ...over, strings: { ...CA11.strings, ...(over.strings || {}) } });

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { SheetMarkerMinigame } = await load('minigames/sheet-marker/sheet-marker-minigame.js');
window.MinigameFramework = FW;
FW.registerScene('sheet-marker', SheetMarkerMinigame);

const writes = [];
let result;
const open = (params) => {
    writes.length = 0; result = undefined;
    document.body.innerHTML = '';
    const ok = FW.startMinigame('sheet-marker', null, {
        write: (n, v) => writes.push([n, v]), landedGlobal: 'kit_landed', ringCooldownMs: 0, ...params,
        onComplete: (success, r) => { result = { success, ...(r || {}) }; }
    });
    assert.ok(ok);
    return FW.currentMinigame;
};
const q = (sel) => document.querySelector(sel);
const qa = (sel) => [...document.querySelectorAll(sel)];
const click = (sel) => { const n = typeof sel === 'string' ? q(sel) : sel; assert.ok(n, `missing ${sel}`); n.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true })); };
const jot = (...keys) => keys.forEach((k) => click(`[data-key="cell-${k}"]`));

test('taker: land it, button writes the global and finishes', () => {
    const m = open({ mode: 'taker' });
    assert.equal(q('.smk-root').dataset.mode, 'taker');
    assert.equal(q('.smk-ring').disabled, true, 'no row, no ring');
    click('[data-key="row-0"]');
    jot('payrollNumber', 'dob', 'postcode');
    assert.equal(qa('.smk-pad-item').length, 3, 'three jotted lines');
    assert.equal(qa('.smk-pad > li').length, 5, 'the name line plus four ruled lines, filled or not');
    click('.smk-ring');
    assert.ok(q('.smk-end[data-landed="true"]'));
    assert.match(q('.smk-finish').textContent, /See what happened/);
    assert.deepEqual(writes, [], 'nothing written before the button');
    click('.smk-finish');
    assert.deepEqual(writes, [['kit_landed', true]]);
    assert.equal(result.finished, true);
    assert.equal(m.getTestState().sheetMarker.landed, true);
});

test('taker: out of calls finishes without writing', () => {
    open({ mode: 'taker' });
    click('[data-key="row-3"]');
    for (let i = 0; i < 3; i++) click('.smk-ring');
    assert.ok(q('.smk-end[data-landed="false"]'));
    assert.match(q('.smk-finish').textContent, /Carry on/);
    assert.equal(q('.smk-ring'), null, 'no ring button after the run');
    click('.smk-finish');
    assert.deepEqual(writes, []);
    assert.equal(result.finished, true);
});

test('taker: stop calling appears after a failed call and ends the run; Payroll row fails at once', () => {
    open({ mode: 'taker' });
    click('[data-key="row-5"]');
    assert.equal(q('.smk-stop'), null);
    click('.smk-ring');
    assert.match(q('.smk-log').textContent, /desk-mate/);
    click('.smk-stop');
    assert.ok(q('.smk-end[data-landed="false"]'));
});

test('taker: the X closes with finished false and writes nothing; a reopen starts fresh', () => {
    const m = open({ mode: 'taker' });
    click('[data-key="row-0"]');
    jot('payrollNumber', 'dob', 'postcode');
    click('.smk-ring');
    m.requestClose();
    assert.equal(result.finished, false);
    assert.deepEqual(writes, []);
    open({ mode: 'taker' });
    assert.equal(qa('.smk-pad-item').length, 0);
    assert.equal(qa('.smk-call').length, 0);
});

test('taker: authored strings and text go in as text, not markup', () => {
    open({ mode: 'taker', taker: { goal: '<img src=x onerror=alert(1)>', strings: { ringButton: '<b>Dial</b>' } } });
    assert.equal(q('.smk-goal').textContent, '<img src=x onerror=alert(1)>');
    assert.equal(q('.smk-ring').textContent, '<b>Dial</b>');
    assert.equal(qa('.smk-root img, .smk-root b').length, 0);
});

test('sender: strike, warning, send, result with Monday column only after sending', () => {
    const m = open({ mode: 'sender' });
    assert.equal(q('.smk-monday'), null, 'Monday column hidden before sending');
    click('[data-key="col-dob"]');
    click('[data-key="rcpt-whitlow"]');
    assert.equal(q('.smk-warning').textContent, 'This recipient is outside Carrholme.');
    click('[data-key="rcpt-whitaker"]');
    assert.equal(q('.smk-warning'), null);
    click('.smk-send');
    assert.ok(q('.smk-result'));
    assert.ok(q('.smk-monday'));
    assert.equal(qa('.smk-monday-line').length, 3);
    assert.equal(qa('.smk-answers li').length, 3);
    click('.smk-finish');
    assert.equal(result.finished, true);
    assert.deepEqual(writes, [], 'sender never writes the landed global');
    assert.equal(m.getTestState().sheetMarker.mode, 'sender');
});

test('sender: external send keeps the warning line; X before send is finished false', () => {
    open({ mode: 'sender' });
    click('[data-key="rcpt-whitlow"]');
    click('.smk-send');
    assert.match(q('.smk-result').textContent, /The warning was there/);
    open({ mode: 'sender', sender: { strings: { resultIntro: 'Payroll checks callers by payroll number, date of birth and postcode.' } } });
    FW.currentMinigame.requestClose();
    assert.equal(result.finished, false);
});

test('sender: a wrong internal Sam gets the wrong-Sam line naming the right one; the right Sam does not', () => {
    const line = (root) => qa(`${root} .smk-line`).find((n) => /does not run payroll/.test(n.textContent));
    open({ mode: 'sender' });
    click('[data-key="rcpt-wilkes"]');
    click('.smk-send');
    const bad = line('.smk-result');
    assert.ok(bad, 'wrong-Sam line shown');
    assert.equal(bad.textContent, 'Sam Wilkes is in Stores and does not run payroll. The right Sam is Sam Whitaker.');
    open({ mode: 'sender' });
    click('[data-key="rcpt-whitaker"]');
    click('.smk-send');
    assert.equal(line('.smk-result'), undefined, 'no wrong-Sam line for the right Sam');
});

test('sender: the right recipient shows the recipientRightLine; a wrong or external send does not', () => {
    const line = (root) => qa(`${root} .smk-line`).find((n) => /Sent to the right recipient/.test(n.textContent));
    open({ mode: 'sender' });
    click('[data-key="rcpt-whitaker"]');
    click('.smk-send');
    assert.ok(line('.smk-result'), 'right-recipient line shown for the correct Sam');
    open({ mode: 'sender' });
    click('[data-key="rcpt-wilkes"]');
    click('.smk-send');
    assert.equal(line('.smk-result'), undefined, 'no right-recipient line for a wrong internal Sam');
    open({ mode: 'sender' });
    click('[data-key="rcpt-whitlow"]');
    click('.smk-send');
    assert.equal(line('.smk-result'), undefined, 'no right-recipient line for an external send');
});

test('sender result: the needed answer column reads as fine, the extras line names the surplus columns', () => {
    open({ mode: 'sender' });
    click('[data-key="rcpt-whitaker"]');
    click('.smk-send');
    const lis = qa('.smk-answers li');
    assert.equal(lis[0].className, 'smk-good', 'payroll number is needed, so it is not marked bad');
    assert.equal(lis[1].className, 'smk-bad');
    assert.equal(lis[2].className, 'smk-bad');
    const extra = qa('.smk-result .smk-line').find((n) => /which Payroll did not need/.test(n.textContent));
    assert.ok(extra, 'extras line shown');
    assert.equal(extra.textContent, 'It also carried Department, Mobile, Start date, Date of birth, Next-of-kin phone, Home postcode, which Payroll did not need.');
    open({ mode: 'sender' });
    for (const k of ['department', 'mobile', 'startDate', 'dob', 'nokPhone', 'postcode']) click(`[data-key="col-${k}"]`);
    click('[data-key="rcpt-whitaker"]');
    click('.smk-send');
    assert.ok(!/which Payroll did not need/.test(q('.smk-result').textContent), 'no extras line for a clean file');
});

test('taker: a jotted dash gets the dash note in the call log', () => {
    open({ mode: 'taker' });
    click('[data-key="row-4"]');
    jot('payrollNumber', 'dob', 'postcode');
    click('.smk-ring');
    assert.ok(qa('.smk-log .smk-bad').some((n) => n.textContent === 'A dash does not answer anything.'));
    open({ mode: 'taker' });
    click('[data-key="row-0"]');
    jot('payrollNumber', 'postcode');
    click('.smk-ring');
    assert.ok(!qa('.smk-log .smk-bad').some((n) => n.textContent === 'A dash does not answer anything.'));
});

// ---- ca11 notepad UX plan
const EMAIL = { from: 'Yusuf <y@x.example>', to: 'Sam W <s@x.example>', subject: 'Overtime', body: 'Ring Payroll on 214.', attachment: 'HR export' };

test('taker: the covering email is shown as an email, as text; the three steps follow the state', () => {
    open({ mode: 'taker', taker: ca11({ email: { ...EMAIL, body: '<img src=x onerror=alert(1)>' } }) });
    const heads = qa('.smk-email dt').map((n) => n.textContent);
    assert.deepEqual(heads, ['From', 'To', 'Subject']);
    assert.equal(q('.smk-email-body').textContent, '<img src=x onerror=alert(1)>');
    assert.equal(qa('.smk-email img').length, 0);
    assert.match(q('.smk-email-attach').textContent, /^Attached: HR export/);
    assert.match(q('.smk-plan').textContent, /Ring Payroll as one of these people/);
    assert.equal(qa('.smk-step').length, 3);
    assert.match(q('.smk-step-current').textContent, /Pick who to be/);
    click('[data-key="row-0"]');
    assert.match(q('.smk-step-current').textContent, /Jot what you'll need for Payroll's security check\. Room for four\./);
    assert.equal(qa('.smk-step-done').length, 1);
    open({ mode: 'taker' });
    assert.equal(q('.smk-email'), null, 'no email without data');
    assert.equal(q('.smk-plan'), null, 'no plan without scenario data');
});

test('taker: step 2 is ticked only once the pad is full or a call is made; after one jot, steps 2 and 3 are both current', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-0"]');
    jot('dob');
    assert.equal(qa('.smk-step-current').length, 2);
    assert.match(qa('.smk-step-current')[0].textContent, /Jot what you'll need/);
    assert.match(qa('.smk-step-current')[1].textContent, /Ring Payroll/);
    assert.equal(qa('.smk-step-done').length, 1, 'only step 1 is done');
    jot('hours', 'rate', 'mobile');
    assert.equal(qa('.smk-step-current').length, 1);
    assert.match(q('.smk-step-current').textContent, /Ring Payroll/);
    assert.equal(qa('.smk-step-done').length, 2, 'a full pad ticks step 2');
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-0"]');
    jot('dob');
    click('.smk-ring');
    assert.equal(qa('.smk-step-done').length, 2, 'a call ticks step 2');
});

test('taker: a jotted cell reads as jotted; the pad shows four ruled lines from the start and a fixed height', () => {
    open({ mode: 'taker' });
    assert.equal(qa('.smk-pad > li').length, 5);
    click('[data-key="row-1"]');
    jot('mobile', 'hours');
    const cell = q('[data-key="cell-mobile"]');
    assert.ok(cell.classList.contains('smk-on-pad'));
    assert.equal(cell.getAttribute('aria-pressed'), 'true');
    assert.equal(q('[data-key="cell-rate"]').classList.contains('smk-on-pad'), false);
    assert.equal(qa('.smk-pad > li').length, 5, 'same line count with two jotted');
    assert.match(q('.smk-pad-name').textContent, /Mandla Dube/);
    assert.match(q('.smk-right h3').textContent, /room for four lines/);
});

test('taker: the fifth click shows a visible pad-full line, cleared by the next successful toggle', () => {
    open({ mode: 'taker' });
    click('[data-key="row-1"]');
    assert.equal(q('.smk-pad-msg').hidden, true);
    jot('mobile', 'hours', 'rate', 'startDate');
    jot('manager');
    const msg = q('.smk-pad-msg');
    assert.equal(msg.hidden, false);
    assert.match(msg.textContent, /The pad is full\. Select a jotted cell \(or a line on the pad\) to cross it off\./);
    assert.match(q('.smk-live').textContent, /The pad is full/, 'still announced');
    jot('rate');
    assert.equal(q('.smk-pad-msg').hidden, true, 'cleared by a successful toggle');
});

test('taker: clicking a line on the pad crosses it off', () => {
    open({ mode: 'taker' });
    click('[data-key="row-1"]');
    jot('mobile', 'hours');
    assert.equal(qa('.smk-pad-item').length, 2);
    click('[data-key="pad-mobile"]');
    assert.deepEqual(qa('.smk-pad-item').map((n) => n.dataset.key), ['pad-hours']);
    assert.equal(q('[data-key="cell-mobile"]').classList.contains('smk-on-pad'), false);
});

test('taker: any cell of an unpicked row picks it; each row keeps its own pad, so a stray click loses nothing', () => {
    const m = open({ mode: 'taker' });
    const dob = q('tr[data-row="2"] td:nth-child(8)');
    click(dob);
    assert.equal(m.getTestState().sheetMarker.row, 2);
    assert.equal(q('.smk-pad-msg').hidden, true, 'nothing to clear yet');
    jot('hours');
    click(q('tr[data-row="3"] td:nth-child(2)'));
    assert.equal(m.getTestState().sheetMarker.row, 3);
    assert.deepEqual(m.getTestState().sheetMarker.pad, [], 'the new row starts with an empty pad');
    assert.match(q('.smk-pad-msg').textContent, /notes are kept/, 'the row left had a jot, so the pad says it is kept');
    jot('rate');
    click(q('tr[data-row="2"] td:nth-child(2)'));
    assert.deepEqual(m.getTestState().sheetMarker.pad, ['hours'], 'back on the first row, its pad is as it was left');
    click(q('tr[data-row="3"] td:nth-child(2)'));
    assert.deepEqual(m.getTestState().sheetMarker.pad, ['rate']);
});

test('taker: Ring says why it is disabled, and the calls-left line carries the fiction', () => {
    open({ mode: 'taker', taker: ca11() });
    assert.equal(q('.smk-ring').disabled, true);
    assert.equal(q('.smk-calls-left').textContent, 'Pick who to be first.');
    click('[data-key="row-0"]');
    assert.equal(q('.smk-calls-left').textContent, '3 calls before Payroll gets wary');
    click('.smk-ring');
    click('.smk-ring');
    assert.equal(q('.smk-calls-left').textContent, '1 call before Payroll gets wary');
    assert.equal(q('.smk-stop').textContent, 'Stop calling Payroll');
});

test('taker: the call is a conversation with speaker tags, your answer and the bank-change opener; older calls collapse', () => {
    open({ mode: 'taker', taker: { strings: { ringing: 'Ringing 214...' } } });
    click('[data-key="row-1"]');
    jot('payrollNumber');
    click('.smk-ring');
    const lines = qa('.smk-call-latest .smk-say').map((n) => n.textContent.trim());
    assert.equal(lines[0], 'Ringing 214...');
    assert.match(lines[1], /^You: Hi, it's Mandla in Laundry\. I've changed banks\./);
    assert.match(lines[2], /^Payroll: I'll just take you through security first\./);
    assert.equal(lines[3], 'Payroll: Payroll number?');
    assert.equal(lines[4], 'You: CL-40355', 'the jotted value is said back');
    assert.equal(lines[5], 'Payroll: Date of birth?');
    assert.match(lines[6], /^You: Give me a second/);
    assert.equal(q('.smk-call-latest .smk-ask').closest('p').querySelector('.smk-who').textContent, 'Payroll:');
    const stall = qa('.smk-call-latest .smk-say.smk-bad')[0];
    assert.equal(stall.querySelector('.smk-who').textContent, 'You:');
    const callBack = qa('.smk-call-latest .smk-say').find((n) => /Ring back/.test(n.textContent));
    assert.ok(!callBack.classList.contains('smk-bad'), 'Payroll\'s line is not styled as an error');
    click('.smk-ring');
    assert.equal(qa('.smk-call').length, 2);
    assert.equal(qa('.smk-call-old').length, 1, 'call 1 collapsed');
    assert.equal(q('.smk-call-summary').textContent, 'Call 1: stopped at "Date of birth?"');
});

test('taker: landing ends with Payroll saying done; Payroll row reply is Payroll speaking', () => {
    open({ mode: 'taker' });
    click('[data-key="row-0"]');
    jot('payrollNumber', 'dob', 'postcode');
    click('.smk-ring');
    const last = qa('.smk-call-latest .smk-say').at(-1).textContent;
    assert.match(last, /^Payroll: Done\. It'll take effect for Friday\./);
    open({ mode: 'taker' });
    click('[data-key="row-5"]');
    click('.smk-ring');
    assert.match(q('.smk-call-latest').textContent, /Payroll: That's my desk-mate/);
});

test('taker: hint1 after a stopped call, hint2 after a second with an unhelpful pad; neither names a column', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-1"]');
    jot('hours');
    assert.equal(q('.smk-hint'), null);
    click('.smk-ring');
    assert.ok(q('.smk-hint1'));
    assert.equal(q('.smk-hint2'), null);
    click('.smk-ring');
    assert.ok(q('.smk-hint2'));
    const text = qa('.smk-hint').map((n) => n.textContent).join(' ').toLowerCase();
    for (const w of ['payroll number', 'date of birth', 'postcode', 'dob']) assert.ok(!text.includes(w), w);
    assert.match(q('.smk-hint1 .smk-hint-label').textContent, /^Nudge:/, 'a nudge carries its own label');
    click('.smk-ring');
    assert.equal(q('.smk-hint'), null, 'no hints once the run is over; the reveal takes over');
});

test('taker: the speakers\' headshots are looked up through npc-headshot; a missing one keeps the line aligned', () => {
    open({ mode: 'taker', taker: { speakers: { you: { spriteSheet: 'female_office_worker_v2' }, payroll: { spriteSheet: 'agnieszka_duda' } } } });
    click('[data-key="row-1"]');
    jot('payrollNumber');
    click('.smk-ring');
    assert.ok(qa('.smk-say .smk-face').length >= 4);
    open({ mode: 'taker' });
    click('[data-key="row-1"]');
    click('.smk-ring');
    assert.ok(qa('.smk-say .smk-face').every((f) => f.hidden), 'no sprite, no face, the box still holds the width');
});

test('taker: the title bar names the sheet; lines appear one at a time when motion is allowed, and X mid-call stops the timer', async () => {
    const m = open({ mode: 'taker', taker: ca11() });
    assert.equal(q('.smk-title').textContent, "Sam W's overtime sheet");
    window.matchMedia = () => ({ matches: false });
    click('[data-key="row-1"]');
    jot('payrollNumber', 'dob');
    click('.smk-ring');
    assert.equal(m.isRevealing(), true);
    assert.equal(q('.smk-ring').disabled, true, 'no second call while the first is playing');
    assert.equal(qa('.smk-call-latest .smk-say').filter((n) => !n.hidden).length, 1);
    assert.equal(q('.smk-end'), null);
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(qa('.smk-call-latest .smk-say').filter((n) => !n.hidden).length, 2);
    m.requestClose();
    assert.equal(m.revealTimer, null);
    delete window.matchMedia;
});

test('taker: with no scenario copy the engine defaults are generic (no ca11 title, plan or nudges)', () => {
    open({ mode: 'taker' });
    assert.equal(q('.smk-title').textContent, 'Sheet marker');
    assert.equal(q('.smk-plan'), null);
    click('[data-key="row-1"]');
    jot('hours');
    click('.smk-ring');
    assert.equal(q('.smk-hint'), null);
    assert.ok(!/Payroll gets wary|Sam W/.test(q('.smk-root').textContent));
});

test('sender: the defend practice keeps its own look (no steps, email, pad or phone panel)', () => {
    open({ mode: 'sender' });
    assert.equal(q('.smk-title').textContent, 'Send it properly');
    for (const sel of ['.smk-steps', '.smk-email', '.smk-pad', '.smk-phone', '.smk-work']) assert.equal(q(sel), null, sel);
    assert.ok(q('.smk-sheet'));
});

// ---- ca11 notepad build review R1
const css = readFileSync(join(here, '../../public/break_escape/css/sheet-marker-minigame.css'), 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const withMotion = async (fn) => { window.matchMedia = () => ({ matches: false }); try { await fn(); } finally { delete window.matchMedia; } };
const active = () => document.activeElement;

test('R1 M1: a double-click on Ring makes one call; two clicks spaced past the cooldown make two', async () => {
    const m = open({ mode: 'taker', taker: ca11(), ringCooldownMs: 700 });   // jsdom: calls appear at once, the reduced-motion path
    click('[data-key="row-1"]');
    jot('hours');
    click('.smk-ring');
    click('.smk-ring');
    assert.equal(m.getTestState().sheetMarker.callsUsed, 1, 'the second click of one gesture is ignored');
    await wait(750);
    click('.smk-ring');
    assert.equal(m.getTestState().sheetMarker.callsUsed, 2, 'a click after the cooldown rings again');
    assert.equal(qa('.smk-call').length, 2);
});

test('R1 M1: the cooldown also holds with motion on, and a refused click changes nothing', async () => {
    await withMotion(async () => {
        const m = open({ mode: 'taker', taker: ca11(), ringCooldownMs: 700 });
        click('[data-key="row-1"]');
        jot('hours');
        click('.smk-ring');
        click('.smk-ring');
        assert.equal(m.getTestState().sheetMarker.callsUsed, 1);
        m.requestClose();
    });
});

test('R1 M2: the call summary (Payroll\'s question) and the new nudge are announced once the reveal ends, and focus never falls to body', async () => {
    await withMotion(async () => {
        const m = open({ mode: 'taker', taker: ca11() });
        click('[data-key="row-1"]');
        jot('hours');
        click('.smk-ring');
        assert.equal(m.isRevealing(), true);
        assert.equal(q('.smk-live').textContent, '', 'nothing announced while the lines are still hidden');
        assert.ok(active() && active() !== document.body, 'focus is on something during the reveal');
        assert.equal(active().dataset.key, 'call-head', 'the call heading holds focus while it plays');
        await wait(350 * 6 + 300);
        assert.equal(m.isRevealing(), false);
        const said = q('.smk-live').textContent;
        assert.match(said, /Call 1: stopped at "Payroll number\?"/, 'the clue is announced');
        assert.match(said, /Nudge: Payroll checks things the real person would know/, 'the new nudge is announced');
        assert.equal(active().dataset.key, 'ring', 'focus returns to Ring when the reveal ends');
        click('.smk-ring');
        await wait(350 * 6 + 300);
        const second = q('.smk-live').textContent;
        assert.match(second, /Call 2: stopped at "Payroll number\?"/);
        assert.match(second, /Nudge: Look at which columns/, 'the second nudge is announced');
        assert.ok(!/Payroll checks things/.test(second), 'a nudge is announced once');
        m.requestClose();
    });
});

test('R1 M2: a landing announces the landing line after its reveal, with focus on Finish', async () => {
    await withMotion(async () => {
        const m = open({ mode: 'taker', taker: ca11() });
        click('[data-key="row-0"]');
        jot('payrollNumber', 'dob', 'postcode');
        click('.smk-ring');
        assert.equal(q('.smk-live').textContent, '', 'not announced while the call lines are hidden');
        assert.equal(active().dataset.key, 'call-head');
        await wait(350 * 10 + 300);
        assert.equal(q('.smk-live').textContent, CA11.strings.landedLine);
        assert.ok(q('.smk-end[data-landed="true"]'));
        assert.equal(active().dataset.key, 'finish');
        m.requestClose();
    });
});

test('R1 M2: instant calls announce the summary straight away', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-1"]');
    jot('payrollNumber');
    click('.smk-ring');
    assert.match(q('.smk-live').textContent, /Call 1: stopped at "Date of birth\?"/);
    assert.equal(active().dataset.key, 'ring');
});

test('R1 M2: closing mid-reveal, then waiting past a tick, renders and announces nothing', async () => {
    await withMotion(async () => {
        const m = open({ mode: 'taker', taker: ca11() });
        click('[data-key="row-1"]');
        jot('hours');
        click('.smk-ring');
        const live = q('.smk-live');
        m.requestClose();
        await wait(800);
        assert.equal(live.textContent, '');
        assert.equal(m.revealTimer, null);
    });
});

test('R1 emphasis: the question has an underline marker in CSS, and no rule leans on font-weight', () => {
    assert.ok(!/font-weight/.test(css), 'the pixel face has one weight; none of the rules should set it');
    const ask = css.match(/\.smk-ask \.smk-said\s*\{([^}]*)\}/);
    assert.ok(ask && /text-decoration:\s*underline/.test(ask[1]), 'Payroll\'s question is underlined');
    assert.ok(/\.smk-who\s*\{[^}]*color:/.test(css), 'the speaker tag is coloured so it separates from the speech');
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-1"]');
    jot('hours');
    click('.smk-ring');
    const asks = qa('.smk-call-latest .smk-ask .smk-said');
    assert.equal(asks.length, 1);
    assert.equal(asks[0].textContent, 'Payroll number?');
});

test('R1 m4: the red pad-full line is cleared when you ring and when you stop', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-1"]');
    jot('mobile', 'hours', 'rate', 'startDate', 'manager');
    assert.equal(q('.smk-pad-msg').hidden, false);
    click('.smk-ring');
    assert.equal(q('.smk-pad-msg').hidden, true);
    jot('manager');
    assert.equal(q('.smk-pad-msg').hidden, false, 'pad is still full of four, so the note returns');
    click('.smk-stop');
    assert.equal(q('.smk-pad-msg').hidden, true);
});

test('R1 m6: wrapped call lines are not double-spaced', () => {
    const said = css.match(/\.smk-said\s*\{([^}]*)\}/)[1];
    assert.match(said, /line-height:\s*24px/);
    assert.match(said, /padding-top:\s*4px/);
});

test('R1 m7: a nudge has its own look: label, left rule, no paper fill or step border', () => {
    const hint = css.match(/\.smk-hint\s*\{([^}]*)\}/)[1];
    assert.match(hint, /border-left:\s*2px/);
    assert.ok(!/#fffdf2/.test(hint) && !/border:\s*2px solid var\(--smk-accent\)/.test(hint));
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-1"]');
    jot('hours');
    click('.smk-ring');
    assert.equal(q('.smk-hint1 .smk-hint-label').textContent.trim(), 'Nudge:');
    assert.match(q('.smk-hint1 .smk-hint-text').textContent, /bank ask you/);
});

test('R1 m8: an older call you opened stays open across re-renders', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-1"]');
    jot('hours');
    click('.smk-ring');
    click('.smk-ring');
    const d = q('.smk-call-old');
    d.open = true;
    d.dispatchEvent(new window.Event('toggle'));
    jot('rate');
    assert.equal(q('.smk-call-old').open, true, 'still open after the jot re-rendered the body');
    q('.smk-call-old').open = false;
    q('.smk-call-old').dispatchEvent(new window.Event('toggle'));
    jot('mobile');
    assert.equal(q('.smk-call-old').open, false);
});

test('R1 m9: crossing a line off the pad leaves focus on the pad, or on the sheet cell when the pad is empty', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-1"]');
    jot('mobile', 'hours');
    click('[data-key="pad-mobile"]');
    assert.equal(active().dataset.key, 'pad-hours', 'the next line on the pad');
    click('[data-key="pad-hours"]');
    assert.equal(active().dataset.key, 'cell-hours', 'the sheet cell once the pad is empty');
});

test('R1 m15/m16: in taker mode every cell is the same box as a cell button, and touch targets are 44px', () => {
    open({ mode: 'taker', taker: ca11() });
    const cells = qa('.smk-sheet tbody td');
    assert.ok(cells.every((td) => td.querySelector('.smk-cell-text, .smk-cell-btn')), 'plain cells and buttons share one box');
    click('[data-key="row-1"]');
    const after = qa('.smk-sheet tbody td');
    assert.ok(after.every((td) => td.querySelector('.smk-cell-text, .smk-cell-btn')));
    assert.match(css, /\.smk-cell-text\s*\{[^}]*border:\s*2px solid transparent/);
    assert.match(css, /\.smk-cell-btn, \.smk-th-btn \{ min-height: 32px/);
    assert.match(css, /@media \(pointer: coarse\)[^}]*\{[^}]*min-height:\s*44px/);
});

test('R1 m17: once Ring is relevant, step 3 is a link that brings Ring into view and focuses it', () => {
    open({ mode: 'taker', taker: ca11() });
    assert.equal(q('.smk-step-link'), null, 'no link before a row is picked');
    click('[data-key="row-1"]');
    jot('hours');
    const link = q('.smk-step-link');
    assert.ok(link, 'step 3 is current once something is jotted');
    assert.match(link.textContent, /Ring Payroll/);
    let scrolled = 0;
    q('.smk-ring').scrollIntoView = () => { scrolled++; };
    click(link);
    assert.equal(scrolled, 1);
    assert.equal(active(), q('.smk-ring'));
    click('.smk-ring');
    assert.equal(q('.smk-step-link').textContent, 'Ring Payroll.', 'still a link between calls');
    assert.equal(q('.smk-step-link').getAttribute('aria-label'), 'Go to Ring Payroll', 'named for what it does');
});

test('R1 m18: the shared spacing is scoped to taker; sender keeps its old values', () => {
    assert.match(css, /\.smk-body\s*\{[^}]*padding:\s*10px 14px 16px/);
    assert.match(css, /\.smk-root\[data-mode="taker"\] \.smk-body\s*\{[^}]*padding:\s*8px 14px 12px/);
    assert.match(css, /\.smk-goal\s*\{[^}]*margin:\s*0 0 6px/);
    assert.match(css, /\.smk-h\s*\{[^}]*margin:\s*8px 0 4px/);
});

test('R1 m14: the stop button no longer reads as giving up on a person', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-1"]');
    click('.smk-ring');
    assert.ok(!/give up/i.test(q('.smk-stop').textContent));
});

test('R1 m12: speakers.you is not in the ca11 data; the learner avatar is the face', () => {
    assert.equal(CA11.speakers.you, undefined);
});

const allBoxed = () => qa('.smk-sheet tbody td').every((td) => td.querySelector('.smk-cell-text, .smk-cell-btn'));

test('R2 M1: the sheet keeps its cell boxes after a landing and after a stop', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-0"]');
    jot('payrollNumber', 'dob', 'postcode');
    click('.smk-ring');
    assert.ok(q('.smk-end[data-landed="true"]'));
    assert.ok(allBoxed(), 'after a landing every cell is still boxed');
    assert.ok(qa('.smk-sheet tbody td .smk-cell-text').length > 0, 'plain cells keep their span');
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-1"]');
    jot('hours');
    click('.smk-ring');
    click('.smk-stop');
    assert.ok(q('.smk-end[data-landed="false"]'));
    assert.ok(allBoxed(), 'after a stop every cell is still boxed');
});

test('R2 m5: leaving a row with notes says they are kept, in the row\'s first name', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-0"]');
    jot('payrollNumber');
    click('[data-key="row-1"]');
    const note = q('.smk-pad-msg');
    assert.equal(note.hidden, false);
    assert.match(note.textContent, /^Priya's notes are kept\./);
    assert.equal(q('.smk-live').textContent, note.textContent);
    click('[data-key="row-0"]');
    assert.equal(q('.smk-pad-msg').hidden, true, 'no note when the row left had nothing jotted');
});

test('R2 m6: stop after a row switch reveals the row Payroll heard', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-0"]');
    jot('payrollNumber');
    click('.smk-ring');
    click('[data-key="row-1"]');
    click('.smk-stop');
    const lines = qa('.smk-reveal li').map((li) => li.textContent);
    assert.match(lines[0], /You had it/, 'the first question was on the pad of the row that rang');
});

test('R3 m3/n5: after Stop the sheet highlight and the pad are the row that rang; no live instruction; no step is current', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-0"]');
    jot('payrollNumber');
    click('.smk-ring');
    click('[data-key="row-1"]');
    click('.smk-stop');
    assert.match(q('.smk-pad-name').textContent, /Priya/, 'the pad names the row that rang');
    assert.ok(q('.smk-row-picked').textContent.includes('Priya'), 'the highlighted row is the one that rang');
    assert.match(q('.smk-pad-item').textContent, /Payroll number/, 'the pad holds what was on it');
    assert.ok(![...qa('.smk-note')].some((n) => /Select cells on the sheet/.test(n.textContent)), 'no live jotting instruction in an ended run');
    assert.equal(qa('.smk-step-current').length, 0, 'no step is current once the run is over');
    assert.equal(q('.smk-step-link'), null);
});

test('R3 m2: the step link stays rendered but disabled during the reveal', async () => {
    await withMotion(async () => {
        const m = open({ mode: 'taker', taker: ca11() });
        click('[data-key="row-1"]');
        jot('hours');
        const before = q('.smk-step-link');
        click('.smk-ring');
        assert.equal(m.isRevealing(), true);
        assert.ok(q('.smk-step-link'), 'still a link mid-call');
        assert.equal(q('.smk-step-link').disabled, true, 'disabled while the call plays');
        await wait(350 * 6 + 300);
        assert.equal(q('.smk-step-link').disabled, false);
        assert.ok(before);
        m.requestClose();
    });
});

test('R3 m4: a jot made mid-reveal keeps focus on that cell when the reveal ends', async () => {
    await withMotion(async () => {
        const m = open({ mode: 'taker', taker: ca11() });
        click('[data-key="row-1"]');
        jot('hours');
        click('.smk-ring');
        click('[data-key="cell-rate"]');
        await wait(350 * 6 + 300);
        assert.equal(m.isRevealing(), false);
        assert.equal(active().dataset.key, 'cell-rate', 'focus stays where the player moved on to');
        assert.match(q('.smk-live').textContent, /Call 1: stopped at/, 'the call is still announced');
        m.requestClose();
    });
});

test('R2 m4: a held key (repeat) on Ring does not ring again', () => {
    const m = open({ mode: 'taker', taker: ca11(), ringCooldownMs: 0 });
    click('[data-key="row-1"]');
    jot('hours');
    const ev = new window.KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
    q('.smk-ring').dispatchEvent(ev);
    assert.equal(ev.defaultPrevented, true, 'auto-repeat is cancelled before it can click');
    const first = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    q('.smk-ring').dispatchEvent(first);
    assert.equal(first.defaultPrevented, false, 'the first press is left alone');
});

test('R2 m8: a refused jot marks its cell; the mark clears on the next change', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-1"]');
    jot('mobile', 'hours', 'rate', 'startDate');
    click('[data-key="cell-manager"]');
    assert.ok(q('[data-key="cell-manager"]').classList.contains('smk-refused'));
    assert.match(css, /\.smk-cell-btn\.smk-jot\.smk-refused:hover[^{]*\{[^}]*2px dashed/, 'the refused mark also wins over hover and focus');
    assert.match(css, /\.smk-cell-btn\.smk-jot\.smk-refused:focus-visible/);
    click('[data-key="cell-hours"]');
    assert.equal(q('.smk-refused'), null);
});

test('R2: one border width, and the step link looks unlike the question emphasis', () => {
    assert.ok(!/\b[3-9]px solid/.test(css.replace(/outline:[^;]*;/g, '')), 'no border thicker than 2px (outlines excepted)');
    const link = css.match(/\.smk-step-link\s*\{([^}]*)\}/)[1];
    const ask = css.match(/\.smk-ask \.smk-said\s*\{([^}]*)\}/)[1];
    assert.match(link, /border:\s*2px solid var\(--smk-accent\)/, 'the chip border is the control\'s own, so the border is clickable');
    assert.match(css, /\.smk-step-current:has\(\.smk-step-link\)\s*\{[^}]*border-width:\s*0/, 'the li carries no border of its own');
    assert.ok(!/min-height:\s*[1-9]/.test(link), 'the link adds no height to the chip');
    assert.ok(!/text-decoration:\s*underline/.test(link), 'the link is not an underline');
    const hv = css.match(/\.smk-step-link:not\(:disabled\):hover\s*\{([^}]*)\}/);
    assert.ok(hv && /border-color:\s*var\(--smk-ink\)/.test(hv[1]) && /box-shadow:\s*inset 0 0 0 2px var\(--smk-ink\)/.test(hv[1]) && !/background/.test(hv[1]), 'hover is a border-colour change with no fill: unlike a jotted cell or the Ring button');
    assert.match(css, /content:\s*' \\2193' \/ ''/, 'the arrow is skipped by screen readers');
    assert.match(ask, /text-decoration:\s*underline/);
    assert.ok(!/border/.test(ask));
    assert.match(css, /\.smk-th-btn\s*\{[^}]*\}/);
    assert.ok(!/(^|\n)\.smk-th-btn[^\n]*min-height: 28px/.test(css), 'the sender header buttons keep 32px');
    assert.ok(!/data-mode="taker"\] \.smk-th-btn/.test(css), 'no dead taker header-button rule');
});

test('R2 m12: an out-of-calls end is announced with the list Payroll asked', () => {
    open({ mode: 'taker', taker: ca11(), ringCooldownMs: 0 });
    click('[data-key="row-1"]');
    jot('hours');
    click('.smk-ring'); click('.smk-ring'); click('.smk-ring');
    const said = q('.smk-live').textContent;
    assert.match(said, /Out of calls/);
    assert.match(said, /You did not have it/);
});

test('no console errors', () => { assert.deepEqual(errors, []); });

test('R4: the dialog is top-anchored (scoped to sheet-marker); the step chip is wholly the control, hovers by border colour, loses its arrow while disabled', () => {
    const anchor = css.match(/\.minigame-container\.minigame-framed\[data-minigame="sheet-marker"\]\s*\{([^}]*)\}/);
    assert.ok(anchor && /justify-content:\s*flex-start/.test(anchor[1]), 'top-anchored so the sheet does not move under the pointer');
    assert.match(css, /\[data-minigame="sheet-marker"\] > \.minigame-game-container\s*\{[^}]*margin:\s*20px auto 0/);
    assert.match(css, /\.smk-step-current:has\(\.smk-step-link\)\s*\{\s*padding:\s*0;[^}]*\}/, 'the chip padding moves to the link');
    assert.match(css, /\.smk-step-link\s*\{[^}]*padding:\s*2px 10px/, 'the whole chip is clickable');
    assert.match(css, /\.smk-step-link:focus-visible\s*\{[^}]*outline-offset:\s*1px/, 'the focus ring stays clear of the next chip');
    assert.match(css, /\.smk-step-link:disabled::after\s*\{\s*content:\s*'';?\s*\}/, 'no arrow while the control does nothing');
});

test('R5 m2: cell jots are ignored for 400ms after the step-3 chip scrolls the sheet', () => {
    open({ mode: 'taker', taker: ca11() });
    click('[data-key="row-1"]');
    jot('hours');
    q('.smk-ring').scrollIntoView = () => {};
    const realNow = Date.now;
    let t = 1_000_000;
    Date.now = () => t;
    try {
        click(q('.smk-step-link'));
        const padBefore = qa('.smk-pad li, .smk-pad-line').length;
        click('[data-key="cell-dob"]');   // the double-click's second click lands on a row that slid under the pointer
        assert.ok(!/smk-on-pad/.test(q('[data-key="cell-dob"]').className), 'not jotted inside the guard window');
        assert.equal(qa('.smk-pad li, .smk-pad-line').length, padBefore);
        t += 399;
        click('[data-key="cell-dob"]');
        assert.ok(!/smk-on-pad/.test(q('[data-key="cell-dob"]').className), 'still guarded at 399ms');
        t += 2;
        click('[data-key="cell-dob"]');
        assert.ok(/smk-on-pad/.test(q('[data-key="cell-dob"]').className), 'jots again after 400ms');
    } finally { Date.now = realNow; }
});

test('taker: callerGlobals write the row Payroll last heard, on any outcome, and nothing when none was rung', () => {
    const map = { name: 'kit_victim_name', first: 'kit_victim_first', payrollNumber: 'kit_victim_pay', startDate: 'kit_victim_start' };
    const m = open({ mode: 'taker', callerGlobals: map });
    click('[data-key="row-2"]');
    jot('payrollNumber', 'dob', 'postcode');
    click('.smk-ring');
    assert.ok(q('.smk-end[data-landed="true"]'));
    click('.smk-finish');
    const got = Object.fromEntries(writes);
    assert.equal(got.kit_landed, true);
    assert.equal(got.kit_victim_name, 'Aisha Karim');
    assert.equal(got.kit_victim_first, 'Aisha');
    assert.equal(got.kit_victim_pay, 'CL-40391');
    assert.equal(got.kit_victim_start, '11/01/2021');
    assert.ok(m);
});

test('taker: callerGlobals skip a row Payroll refused (Hannah): nothing written when only that was rung', () => {
    open({ mode: 'taker', callerGlobals: { name: 'kit_victim_name', first: 'kit_victim_first' } });
    click('[data-key="row-5"]');
    click('.smk-ring');
    click('.smk-stop');
    click('.smk-finish');
    assert.equal(writes.some(([n]) => n === 'kit_victim_name' || n === 'kit_victim_first'), false, 'the fallback shows');
});

test('taker: callerGlobals name the call that landed after an earlier refusal', () => {
    open({ mode: 'taker', callerGlobals: { name: 'kit_victim_name' } });
    click('[data-key="row-5"]');
    click('.smk-ring');
    click('[data-key="row-2"]');
    jot('payrollNumber', 'dob', 'postcode');
    click('.smk-ring');
    assert.ok(q('.smk-end[data-landed="true"]'));
    click('.smk-finish');
    assert.equal(Object.fromEntries(writes).kit_victim_name, 'Aisha Karim');
});

test('taker: callerGlobals use the last call Payroll did not refuse when nothing landed', () => {
    open({ mode: 'taker', callerGlobals: { name: 'kit_victim_name' } });
    click('[data-key="row-2"]');
    click('.smk-ring');           // nothing jotted: Payroll takes the call, the questions stall
    click('[data-key="row-5"]');
    click('.smk-ring');           // refused, and it is the last call made
    click('.smk-stop');
    click('.smk-finish');
    assert.equal(Object.fromEntries(writes).kit_victim_name, 'Aisha Karim');
});

test('taker: callerGlobals are not written when the X closes the scene', () => {
    const m = open({ mode: 'taker', callerGlobals: { name: 'kit_victim_name' } });
    click('[data-key="row-2"]');
    jot('payrollNumber', 'dob', 'postcode');
    click('.smk-ring');
    m.requestClose();
    assert.equal(result.finished, false);
    assert.equal(writes.some(([n]) => n === 'kit_victim_name'), false);
});
