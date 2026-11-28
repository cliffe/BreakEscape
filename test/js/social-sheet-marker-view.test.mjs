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
    'minigames/sheet-marker/sheet-marker-defaults.js', 'systems/global-writer.js',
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
        write: (n, v) => writes.push([n, v]), landedGlobal: 'kit_landed', ...params,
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
    assert.equal(qa('.smk-pad-item').length, 4, 'name plus three jotted');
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

test('no console errors', () => { assert.deepEqual(errors, []); });
