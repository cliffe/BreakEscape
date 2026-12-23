// Skip takes two presses on its own button, with no browser dialog. The first changes its words for
// 4 seconds; a second in that time skips. A held key, or one tap arriving twice, is one press.
// Run with: node test/js/tutorial-skip-two-press.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const win = dom.window;
globalThis.window = win;
globalThis.document = win.document;
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.confirm = () => { throw new Error('no browser dialog'); };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'x' }, configurable: true, writable: true });
win.gameState = { globalVariables: {} };
win.matchMedia = () => ({ matches: false });
win.gameScenario = {};

// A hand-wound clock, so nothing waits in real time
let now = 1000;
let timers = new Map();
let nextId = 1;
Date.now = () => now;
globalThis.setTimeout = (fn, ms) => { timers.set(nextId, { fn, at: now + ms }); return nextId++; };
globalThis.clearTimeout = (id) => timers.delete(id);
globalThis.setInterval = () => 0;
globalThis.clearInterval = () => {};
function advance(ms) {
    now += ms;
    for (const [id, t] of [...timers]) if (t.at <= now) { timers.delete(id); t.fn(); }
}

const { TutorialManager } = await import(dataUrl(readFileSync(join(js, 'systems/tutorial-manager.js'), 'utf8')
    .split("'../ui/hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`)));

function start() {
    document.body.innerHTML = '';
    timers = new Map();
    let done = 0;
    const t = new TutorialManager();
    t.start(() => { done++; });
    const button = document.querySelector('.tutorial-skip');
    // detail 1 is a mouse or touch click, 0 a keyboard one
    const press = (detail = 1) => button.dispatchEvent(new win.MouseEvent('click', { bubbles: true, detail }));
    return { t, button, press, done: () => done };
}

test('the first press only changes the words; the second skips', () => {
    const { t, button, press, done } = start();
    press();
    assert.equal(button.textContent, 'Press again to skip');
    assert.equal(button.getAttribute('aria-label'), 'Press again to skip');
    assert.ok(t.active);
    advance(1000);
    press();
    assert.equal(t.active, false);
    assert.equal(done(), 1);
    assert.equal(document.querySelector('.tutorial-overlay'), null);
    assert.equal(timers.size, 0);
});

test('after 4 seconds the words go back, and the next press starts again', () => {
    const { t, button, press } = start();
    press();
    advance(3999);
    assert.equal(button.textContent, 'Press again to skip');
    advance(1);
    assert.equal(button.textContent, 'Skip Tutorial');
    assert.ok(button.querySelector('.tutorial-skip-rest'), 'the short phone label still works');
    assert.equal(button.getAttribute('aria-label'), 'Skip Tutorial');
    press();
    assert.ok(t.active);
    assert.equal(button.textContent, 'Press again to skip');
});

test('one tap arriving twice is one press', () => {
    const { t, press } = start();
    press();
    advance(20);
    press();
    assert.ok(t.active);
});

test('a held Enter does not press again; a mouse press drops focus, a keyboard one keeps it', () => {
    const { t, button, press } = start();
    const key = (k, repeat) => {
        const e = new win.KeyboardEvent('keydown', { key: k, repeat, bubbles: true, cancelable: true });
        button.dispatchEvent(e);
        return e.defaultPrevented;   // prevented means the browser makes no click
    };
    assert.equal(key('Enter', false), false);
    assert.equal(key(' ', false), false);
    assert.equal(key('Enter', true), true);
    assert.equal(key(' ', true), true);
    assert.equal(key('Tab', true), false);

    button.focus();
    press(0);
    assert.equal(document.activeElement, button);
    advance(500);
    press(0);
    assert.equal(t.active, false);

    const second = start();
    second.button.focus();
    second.press(1);
    assert.notEqual(document.activeElement, second.button);
});

test('finishing or relaunching clears the timer', () => {
    for (const end of ['complete', 'relaunch']) {
        const { t, press } = start();
        press();
        assert.equal(timers.size, 1);
        t[end]();
        assert.equal(timers.size, 0, end);
        assert.equal(t.skipTimer, null, end);
        if (end === 'relaunch') assert.equal(document.querySelector('.tutorial-skip').textContent, 'Skip Tutorial');
    }
});

test('moving to the next step puts Skip back to two presses', () => {
    const { t, button, press } = start();
    press();
    advance(500);
    t.showStep(t.currentStep + 1);
    assert.equal(button.textContent, 'Skip Tutorial');
    press();
    assert.ok(t.active);
});
