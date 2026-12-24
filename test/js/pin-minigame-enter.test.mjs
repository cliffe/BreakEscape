// A second Enter while a PIN check is pending is ignored (m02 playtest F3):
// the auto-submit at full length plus a manual Enter used to burn two attempts.
// Run with: node test/js/pin-minigame-enter.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '../../public/break_escape/js/minigames/pin/pin-minigame.js');
const root = mkdtempSync(join(tmpdir(), 'pin-minigame-'));
const dir = join(root, 'minigames');
mkdirSync(join(dir, 'pin'), { recursive: true });
mkdirSync(join(root, 'utils'));
writeFileSync(join(root, 'utils', 'lock-scope-refusal.js'), readFileSync(join(here, '../../public/break_escape/js/utils/lock-scope-refusal.js'), 'utf8'));
writeFileSync(join(root, 'utils', 'scroll-cue.js'), readFileSync(join(here, '../../public/break_escape/js/utils/scroll-cue.js'), 'utf8'));
mkdirSync(join(dir, 'framework'));
writeFileSync(join(dir, 'framework', 'base-minigame.js'), 'export class MinigameScene { constructor() {} }\n');
writeFileSync(join(root, 'package.json'), '{"type":"module"}');
writeFileSync(join(dir, 'pin', 'pin-minigame.mjs'), readFileSync(src, 'utf8'));
globalThis.window = { ApiClient: {}, breakEscapeConfig: { gameId: 1 } };
const mod = await import(pathToFileURL(join(dir, 'pin', 'pin-minigame.mjs')).href);
const PinMinigame = mod.PinMinigame || Object.values(mod).find(v => typeof v === 'function' && v.prototype?.handleEnter);

function makePin() {
    const pin = Object.create(PinMinigame.prototype);
    Object.assign(pin, { isLocked: false, pinLength: 4, currentInput: '1234', attemptCount: 0, attempts: [], checkPending: false });
    pin.calls = 0;
    pin.validatePinWithServer = (input) => { pin.calls++; return new Promise(r => setTimeout(() => r(false), 20)); };
    pin.updateAttemptsDisplay = () => {};
    pin.updateDisplay = () => {};
    pin.handleFailure = () => { pin.currentInput = ''; };
    pin.handleSuccess = () => {};
    return pin;
}

test('two Enters during one pending check cost one attempt', async () => {
    const pin = makePin();
    await Promise.all([pin.handleEnter(), pin.handleEnter()]);
    assert.equal(pin.calls, 1);
    assert.equal(pin.attemptCount, 1);
    assert.equal(pin.attempts.length, 1);
});

test('input is ignored while a check is pending, and accepted after', async () => {
    const pin = makePin();
    const pending = pin.handleEnter();
    pin.handleBackspace();
    assert.equal(pin.currentInput, '1234');
    await pending;
    assert.equal(pin.checkPending, false);
    pin.currentInput = '12';
    globalThis.window.playUISound = () => {};
    pin.handleNumberInput('5');
    assert.equal(pin.currentInput, '125');
});

// ENTER on a part-filled pad used to do nothing at all, with no word of why.
function makeShortPin(currentInput) {
    const pin = makePin();
    const sounds = [];
    globalThis.window.playUISound = (name) => sounds.push(name);
    Object.assign(pin, {
        currentInput, sounds, dustSet: null,
        messageLineElement: { textContent: '', className: '' },
        showFailure: () => assert.fail('the framework toast is not used')
    });
    return pin;
}
const line = (pin) => pin.messageLineElement.textContent;

test('ENTER on a part-filled pad says how many digits, and is no attempt', async () => {
    const pin = makeShortPin('12');
    await pin.handleEnter();
    assert.equal(line(pin), 'Needs 4 digits');
    assert.equal(pin.messageLineElement.className, 'pin-minigame-message', 'not styled as a wrong code');
    assert.deepEqual(pin.sounds, [], 'no reject sound');
    assert.equal(pin.currentInput, '12', 'the digits stay');
    assert.deepEqual([pin.calls, pin.attemptCount, pin.attempts.length], [0, 0, 0]);
    assert.equal(pin.checkPending, false);
});

test('the next digit or DEL takes the line away', async () => {
    for (const key of ['digit', 'del']) {
        const pin = makeShortPin('12');
        await pin.handleEnter();
        if (key === 'digit') pin.handleNumberInput('3'); else pin.handleBackspace();
        assert.equal(line(pin), '', key);
    }
});

test('an empty pad says it too, but a wrong-code line stays up', async () => {
    const pin = makeShortPin('');
    await pin.handleEnter();
    assert.equal(line(pin), 'Needs 4 digits');
    const wrong = makeShortPin('');
    wrong.showPinMessage('Incorrect PIN. 2 attempts remaining.', 'wrong');
    await wrong.handleEnter();
    assert.equal(line(wrong), 'Incorrect PIN. 2 attempts remaining.');
    assert.equal(wrong.messageLineElement.className, 'pin-minigame-message wrong');
});

test('DEL before the timed submit leaves the pad quiet', async () => {
    const pin = makeShortPin('123');
    pin.handleNumberInput('4');
    pin.handleBackspace();
    await new Promise(r => setTimeout(r, 350));
    assert.equal(line(pin), '');
    assert.equal(pin.calls, 0);
});

test('a locked or checking pad stays quiet', async () => {
    for (const state of [{ isLocked: true }, { checkPending: true }]) {
        const pin = Object.assign(makeShortPin('12'), state);
        await pin.handleEnter();
        assert.equal(line(pin), '');
    }
});

test('another line written over it is not cleared by the next digit', async () => {
    const pin = makeShortPin('12');
    await pin.handleEnter();
    pin.showPinMessage('Another line');
    pin.handleNumberInput('3');
    assert.equal(line(pin), 'Another line');
});
