// The joined console: the Commands area upright, sideways and on a desktop; a Mythos run (_heldByRun) beside the
// typed-ahead queue; a press tapped twice while it waits; a press still waiting when the console closes.
// Run with: node test/js/console-join.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadFixture } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const CSS = readFileSync(join(here, '../../public/break_escape/css/network-console.css'), 'utf8');

const tmp = mkdtempSync(join(tmpdir(), 'console-join-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
const copyFolder = (rel) => {
    for (const name of readdirSync(join(js, rel))) {
        const sub = `${rel}/${name}`;
        if (statSync(join(js, sub)).isDirectory()) copyFolder(sub);
        else if (name.endsWith('.js')) { mkdirSync(dirname(join(tmp, sub)), { recursive: true }); writeFileSync(join(tmp, sub), readFileSync(join(js, sub), 'utf8')); }
    }
};
copyFolder('minigames/network-view');
// The terminal's desktop helpers (and what they import) sit outside the folder
for (const f of ['utils/desktop-answer.js', 'utils/sync-before-fetch.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/container-read.js', 'utils/read-action.js', 'minigames/container/container-item-image.js', 'minigames/ops-cracker/ops-cracker-model.js']) {
    mkdirSync(dirname(join(tmp, f)), { recursive: true });
    writeFileSync(join(tmp, f), readFileSync(join(js, f), 'utf8'));
}
const load = (f) => import(pathToFileURL(join(tmp, 'minigames/network-view', f)).href);
const TERM = await load('network-view-terminal.js');
const { TerminalRenderer, SMALL_SCREEN_QUERY, runningNote } = TERM;
const { offers: offersOf } = await load('view-controls.js');
const { commandFor } = await load('terminal-grammar.js');
const FMT = await load('terminal-format.js');

const PHONE_UPRIGHT = '(max-width: 600px) and (min-height: 500.02px) and (pointer: coarse)';
const PHONE_SIDE = '(max-height: 500px) and (pointer: coarse)';
const clone = (v) => JSON.parse(JSON.stringify(v));
const viewOf = (name) => {
    const d = loadFixture(name);
    return clone({ ...d.footholds[0], techniques: d.techniques || loadFixture('techniques').techniques });
};
const tick = () => new Promise(r => setTimeout(r, 0));
let n = 0;

/** The media queries that match, for a stubbed matchMedia. */
function media(matching) {
    window.matchMedia = (q) => ({ matches: matching.includes(q), addEventListener() {}, removeEventListener() {} });
}

/**
 * A mounted Terminal on a view. `answers`: perform returns a promise the test settles (a request out), so typed
 * lines and presses wait behind it. `scene.hail.running` stands for a Mythos run.
 */
function setup(view, { answers = false } = {}) {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const footholdId = `term_join_${(n += 1)}`;
    const t = { calls: [], root, footholdId, view, res: [], stops: 0 };
    t.scene = { footholdId, hail: { running: false }, assistant: { name: 'Mythos' } };
    t.log = FMT.logFor(footholdId, { create: true });
    t.ctx = {
        perform: (offer, echo) => {
            t.calls.push(echo ?? offer?.action);
            return answers ? new Promise(r => t.res.push(r)) : undefined;
        },
        requestClose: () => {},
        requestSkin: () => false,
        stopRun: () => { t.stops += 1; }
    };
    t.offers = () => offersOf(t.view, {}).map(o => ({ ...o, command: commandFor(o, t.view) }));
    t.draw = () => t.r.render(t.view, t.offers(), t.scene);
    t.r = new TerminalRenderer({ suggest: true });
    t.r.mount(root, t.ctx);
    t.draw();
    t.input = root.querySelector('input');
    t.type = (text) => { t.input.value = text; t.input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    t.enter = (text) => { if (text !== undefined) t.type(text); t.input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); };
    t.logText = () => [...root.querySelectorAll('.network-term-line-out')].map(e => e.textContent);
    t.lines = () => t.log.lines.map(l => l.map(s => s.text).join(''));
    t.wrap = () => root.querySelector('.network-term');
    t.toggle = () => root.querySelector('.network-term-fold');
    t.list = () => root.querySelector('.network-term-list');
    t.keys = () => [...root.querySelectorAll('.network-term-keys button')].filter(b => !b.hidden).map(b => b.textContent);
    t.check = () => [...root.querySelectorAll('.network-term-list button')].find(b => !b.disabled && /^Check\b/.test(b.textContent));
    t.answer = async () => { t.res.shift()?.({}); await tick(); await tick(); };
    return t;
}

// ----- The Commands area -----

test('upright phone: Commands is a key, the list opens under the keys, the chips give it room, a press folds it', () => {
    media([PHONE_UPRIGHT, SMALL_SCREEN_QUERY]);
    const t = setup(viewOf('techniques'));
    assert.deepEqual(t.keys(), ['Tab', 'Up', 'Ctrl+C', 'Enter', 'Commands']);
    assert.ok(t.wrap().classList.contains('network-term-keyed'));
    assert.equal(t.toggle().parentElement.className, 'network-term-keys');
    // One Commands control on screen
    assert.equal(t.root.querySelectorAll('.network-term-fold').length, 1);
    assert.equal(t.list().parentElement.previousElementSibling.className, 'network-term-keys');
    t.toggle().click();
    assert.equal(t.list().hidden, false);
    assert.equal(t.toggle().textContent, 'Commands', 'the key keeps its one-word label');
    assert.ok(t.wrap().classList.contains('network-term-open'));
    // Open under the keys: the chips go, the log stays (the log-takeover rule is for wider or sideways screens)
    assert.match(CSS, /\.network-term\.network-term-keyed\.network-term-open \.network-term-suggest \{ display: none; \}/);
    assert.match(CSS, /\.network-term\.network-term-open:not\(\.network-term-keyed\) \.network-term-log \{ display: none; \}/);
    assert.match(CSS, /\.network-term\.network-term-keyed > \.network-term-strip \{[^}]*max-height: 232px;/);
    t.check().click();
    assert.equal(t.list().hidden, true, 'a command pressed on a phone folds the list');
    assert.equal(t.calls.length, 1);
    t.r.unmount();
});

test('sideways touch phone (844x390): Commands is the sixth key, the list takes the log\'s place, and the prompt\'s focus folds it', () => {
    media([PHONE_SIDE, SMALL_SCREEN_QUERY, '(pointer: coarse)']);
    const t = setup(viewOf('techniques'));
    assert.deepEqual(t.keys(), ['Tab', 'Up', 'Ctrl+C', 'Ctrl+Z', 'Enter', 'Commands']);
    assert.notEqual(document.activeElement, t.input, 'opening does not raise the keyboard');
    assert.ok(!t.wrap().classList.contains('network-term-keyed'));
    assert.equal(t.root.querySelectorAll('.network-term-fold').length, 1);
    assert.ok(t.list().parentElement.nextElementSibling.classList.contains('network-term-log'), 'the list is where the log is');
    if (!t.list().hidden) t.toggle().click();
    // Opened with the prompt focused (iOS leaves the focus there on a tap): the prompt lets go, so the list shows
    t.input.focus();
    t.toggle().click();
    assert.ok(t.wrap().classList.contains('network-term-open'));
    assert.notEqual(document.activeElement, t.input);
    t.input.focus();
    assert.equal(t.list().hidden, true, 'back at the prompt, the output is there');
    t.toggle().click();
    t.check().click();
    assert.equal(t.list().hidden, true);
    assert.equal(t.toggle().textContent, 'Commands');
    assert.match(CSS, /\.network-term-side \.network-term-strip:has\(> \.network-term-list\[hidden\]\) \{ display: none; \}/);
    t.r.unmount();
});

test('a short window with a mouse: the list keeps its own button over it and takes the log\'s place; a press folds it', () => {
    media([SMALL_SCREEN_QUERY]);
    const t = setup(viewOf('techniques'));
    assert.deepEqual(t.keys(), ['Tab', 'Up', 'Ctrl+C', 'Ctrl+Z', 'Enter']);
    assert.ok(!t.wrap().classList.contains('network-term-keyed'));
    assert.equal(t.toggle().parentElement.className, 'network-term-strip');
    assert.ok(t.toggle().classList.contains('minigame-button'));
    assert.equal(t.toggle().nextElementSibling, t.list());
    assert.equal(t.root.querySelectorAll('.network-term-fold').length, 1);
    if (t.list().hidden) t.toggle().click();
    assert.ok(t.wrap().classList.contains('network-term-open'));
    assert.equal(t.toggle().textContent, FMT.STRIP_OPEN_LABEL);
    t.check().click();
    assert.equal(t.list().hidden, true);
    assert.equal(t.toggle().textContent, FMT.STRIP_LABEL);
    t.r.unmount();
});

test('desktop: the list sits over the log with its own button and stays open after a press', () => {
    media([]);
    const t = setup(viewOf('techniques'));
    assert.ok(!t.wrap().classList.contains('network-term-keyed'));
    assert.equal(t.toggle().parentElement.className, 'network-term-strip');
    assert.equal(t.list().parentElement.nextElementSibling.classList.contains('network-term-log'), true);
    if (t.list().hidden) t.toggle().click();
    t.check().click();
    assert.equal(t.list().hidden, false);
    assert.equal(t.calls.length, 1);
    t.r.unmount();
});

// ----- A Mythos run and the typed-ahead queue -----

test('a press during a run is noted, not sent and not queued', () => {
    media([]);
    const t = setup(viewOf('techniques'));
    t.scene.hail.running = true;
    t.draw();
    t.check().click();
    t.check().click();
    assert.equal(t.calls.length, 0);
    assert.equal(t.r._wait, null, 'nothing waits for the run to end');
    const note = runningNote('Mythos');
    assert.equal(t.lines().filter(l => l === note).length, 1, 'said once while it is the last line');
    t.scene.hail.running = false;
    t.draw();
    assert.equal(t.calls.length, 0, 'the run ending sends nothing that was only noted');
    t.r.unmount();
});

test('lines and a press held before a run wait for its end, then go once each', async () => {
    media([]);
    const t = setup(viewOf('techniques'), { answers: true });
    t.check().click();
    t.enter('hosts');
    t.check().click();
    assert.equal(t.calls.length, 1);
    assert.equal(t.r._wait.held.length, 2);
    // A run starts before the first answer comes back
    t.scene.hail.running = true;
    t.draw();
    await t.answer();
    assert.equal(t.calls.length, 1, 'answered during the run: the queue still waits');
    assert.equal(t.r._wait.held.length, 2, 'and nothing was dropped');
    t.draw();
    assert.equal(t.calls.length, 1);
    // The run ends: what waited goes, in order, once
    t.scene.hail.running = false;
    t.draw();
    assert.ok(t.logText().some(l => /hosts/.test(l)));
    assert.equal(t.calls.length, 2, 'the held Check went once');
    await t.answer();
    t.draw();
    assert.equal(t.calls.length, 2, 'and not again');
    t.r.unmount();
});

// ----- REVIEW_PR4 a: a press already waiting is not queued again -----

test('a press tapped again while the same one waits is not queued twice; typed lines may repeat', async () => {
    media([]);
    const t = setup(viewOf('techniques'), { answers: true });
    t.check().click();
    t.enter('help');
    t.check().click();
    t.check().click();
    t.check().click();
    t.enter('help');
    const held = t.r._wait.held.map(x => (typeof x === 'string' ? x : x.press.action));
    assert.deepEqual(held, ['help', 'check', 'help']);
    for (let i = 0; i < 5; i++) { await t.answer(); t.draw(); }
    assert.equal(t.calls.length, 2, 'one Check out, one after the queue: not four');
    t.r.unmount();
});

test('a press that is out and unanswered is not queued behind typed lines again', () => {
    media([]);
    const t = setup(viewOf('techniques'), { answers: true });
    t.check().click();
    t.enter('help');
    // The scene marks the Check as out (pending) on its next draw
    const offers = t.offers().map(o => (o.action === 'check' && o.command === t.calls[0] ? { ...o, pending: true } : o));
    t.r.render(t.view, offers, t.scene);
    // Its button is drawn "Checking..." and disabled; a tap that still lands on it (a stale button) is not queued
    const check = [...t.root.querySelectorAll('.network-term-list button')].find(b => /^Checking\b/.test(b.textContent));
    check.disabled = false;
    check.click();
    assert.deepEqual(t.r._wait.held.map(x => (typeof x === 'string' ? x : 'press')), ['help']);
    t.r.unmount();
});

// ----- REVIEW_PR4 b: a press still waiting at close says so -----

test('a press still waiting when the console closes gets the note a typed line gets', () => {
    media([]);
    const t = setup(viewOf('techniques'), { answers: true });
    t.check().click();
    t.enter('help');
    t.check().click();
    const command = t.r._wait.held.find(x => typeof x === 'object').press.command;
    t.r.unmount();
    const tail = t.lines().slice(-2);
    assert.deepEqual(tail, ['Not run: help. Type it again.', `Not run: ${command}. Type it again.`]);
});

test('Unplug never waits behind typed lines; a press that is not Unplug still does', () => {
    media([]);
    const t = setup(viewOf('techniques'), { answers: true });
    t.check().click();
    t.enter('hosts');
    assert.equal(t.calls.length, 1);
    t.r._press({ action: 'unplug', target: null, command: null });
    assert.equal(t.calls.length, 2, 'sent at once');
    assert.equal(t.r._wait.held.length, 1, 'the typed line still waits');
    t.r.unmount();
});

test('Ctrl+C away from the prompt stops a run and drops the lines typed ahead, as at the prompt; Stop keeps them', () => {
    for (const how of ['page', 'stop']) {
        media([]);
        const t = setup(viewOf('techniques'), { answers: true });
        t.check().click();
        t.enter('hosts');
        t.scene.hail.running = true;
        t.draw();
        if (how === 'page') document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'c', ctrlKey: true, bubbles: true, cancelable: true }));
        else t.root.querySelector('.network-term-stop').click();
        assert.equal(t.stops, 1, how);
        assert.equal(t.r._wait?.held.length ?? 0, how === 'page' ? 0 : 1, how);
        t.r.unmount();
    }
});
