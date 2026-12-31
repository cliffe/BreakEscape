// A lit log row with no lights says "no match" (hidden from screen readers, whose row label already
// says it). Run with: node test/js/pin-lit-rows.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '../../public/break_escape/js/minigames/pin/pin-minigame.js');
const root = mkdtempSync(join(tmpdir(), 'pin-lit-'));
const dir = join(root, 'minigames');
mkdirSync(join(dir, 'pin'), { recursive: true });
mkdirSync(join(root, 'utils'));
writeFileSync(join(root, 'utils', 'lock-scope-refusal.js'), readFileSync(join(here, '../../public/break_escape/js/utils/lock-scope-refusal.js'), 'utf8'));
writeFileSync(join(root, 'utils', 'scroll-cue.js'), readFileSync(join(here, '../../public/break_escape/js/utils/scroll-cue.js'), 'utf8'));
mkdirSync(join(dir, 'framework'));
writeFileSync(join(dir, 'framework', 'base-minigame.js'), `
export class MinigameScene {
    constructor(container, params) { this.container = container; this.params = params; }
    getTestState() { return {}; }
}
`);
writeFileSync(join(root, 'package.json'), '{"type":"module"}');
writeFileSync(join(dir, 'pin', 'pin-minigame.mjs'), readFileSync(src, 'utf8'));

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = { breakEscapeConfig: { gameId: 1 } };
globalThis.document = dom.window.document;
const { PinMinigame } = await import(pathToFileURL(join(dir, 'pin', 'pin-minigame.mjs')).href);

function makePin(attempts) {
    const pin = new PinMinigame({}, { correctPin: null, pinLength: 4, hasPinCracker: true, type: 'door', lockable: {} });
    pin.attemptsLogElement = document.createElement('div');
    pin.attemptsLiveElement = document.createElement('div');
    pin.infoLeakToggleElement = { checked: true };
    pin.attempts = attempts;
    return pin;
}

const none = { input: '1111', isCorrect: false, feedback: { rightPlace: 0, rightNumber: 0 } };
const some = { input: '2222', isCorrect: false, feedback: { rightPlace: 1, rightNumber: 0 } };
const rows = (pin) => { pin.updateAttemptsDisplay(); return pin.attemptsLogElement.querySelectorAll('.pin-minigame-attempt'); };

test('lights on: rows are lit, and only the empty one says "no match", inside the hidden lights box', () => {
    const [a, b] = rows(makePin([{ ...none }, { ...some }]));
    assert.ok(a.classList.contains('lit') && b.classList.contains('lit'));
    const word = a.querySelector('.pin-minigame-attempt-nomatch');
    assert.equal(word.textContent, 'no match');
    assert.equal(word.parentNode.getAttribute('aria-hidden'), 'true');
    assert.equal(a.getAttribute('aria-label'), 'Guess 1, 1 1 1 1: no right digits');
    assert.equal(b.querySelector('.pin-minigame-attempt-nomatch'), null);
});

test('lights off: no lit class and no "no match"', () => {
    const pin = makePin([{ ...none }]);
    pin.infoLeakToggleElement.checked = false;
    const [a] = rows(pin);
    assert.ok(!a.classList.contains('lit'));
    assert.equal(a.querySelector('.pin-minigame-attempt-nomatch'), null);
});

test('switching the lights off hides the icon and the key but keeps their space', () => {
    const pin = makePin([]);
    pin.pinCrackerIconElement = document.createElement('img');
    pin.pinCrackerHelpElement = document.createElement('div');
    for (const [checked, visibility] of [[false, 'hidden'], [true, '']]) {
        pin.infoLeakToggleElement.checked = checked;
        pin.updatePinCrackerIcon();
        for (const el of [pin.pinCrackerIconElement, pin.pinCrackerHelpElement]) {
            assert.equal(el.style.visibility, visibility);
            assert.equal(el.style.display, '', 'display: none would move the keys');
        }
    }
});
