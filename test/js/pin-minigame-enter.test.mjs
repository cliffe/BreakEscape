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

// A check that got no answer used to end as "Incorrect PIN" with the reject sound, on a right code.
function makeLivePin(answers) {
    const pin = makeShortPin('');
    delete pin.validatePinWithServer;
    delete pin.handleFailure;
    pin.sent = [];
    pin.solved = 0;
    pin.refused = [];
    Object.assign(pin, {
        maxAttempts: 5, dustSet: null, hasPinCracker: false, infoLeakMode: false,
        params: { type: 'door', lockable: { doorProperties: { connectedRoom: 'vault' } }, onRefused: (r) => pin.refused.push(r) }
    });
    pin.handleSuccess = () => { pin.solved++; };
    globalThis.window.ApiClient = {
        unlock: async (type, id, code) => {
            pin.sent.push(code);
            const answer = answers.shift();
            if (answer instanceof Error) throw answer;
            return answer;
        }
    };
    return pin;
}
const status = (code) => Object.assign(new Error(`HTTP ${code}`), { status: code, body: {} });
const NETWORK_LINE = 'Network error. Press ENTER to try again.';
const noAnswers = { 'dropped request': () => new TypeError('Failed to fetch'), 'server fault': () => status(503) };

for (const [name, fail] of Object.entries(noAnswers)) {
    test(`${name}: the network line stays, nothing is counted, and ENTER sends the same code again`, async () => {
        const pin = makeLivePin([fail(), fail(), { success: true }]);
        pin.currentInput = '1234';
        for (let i = 0; i < 2; i++) {
            await pin.handleEnter();
            assert.equal(line(pin), NETWORK_LINE);
            assert.equal(pin.currentInput, '1234', 'the code stays');
            assert.deepEqual([pin.attemptCount, pin.attempts.length, pin.isLocked], [0, 0, false]);
            assert.deepEqual(pin.sounds, [], 'no reject sound');
            assert.deepEqual(pin.refused, []);
        }
        await pin.handleEnter();
        assert.deepEqual(pin.sent, ['1234', '1234', '1234']);
        assert.equal(pin.solved, 1);
        assert.deepEqual([pin.attemptCount, pin.attempts.length], [1, 1]);
        assert.equal(line(pin), '', 'the line went when the code was sent again');
    });
}

test('after a dropped request, a digit starts the code over and DEL edits it', async () => {
    const typed = makeLivePin([noAnswers['dropped request']()]);
    typed.currentInput = '1234';
    await typed.handleEnter();
    typed.handleNumberInput('9');
    assert.deepEqual([typed.currentInput, line(typed)], ['9', '']);
    typed.handleNumberInput('8');
    assert.equal(typed.currentInput, '98', 'only the first digit clears it');

    const edited = makeLivePin([noAnswers['dropped request']()]);
    edited.currentInput = '1234';
    await edited.handleEnter();
    edited.handleBackspace();
    assert.deepEqual([edited.currentInput, line(edited)], ['123', '']);
    edited.handleNumberInput('5');
    assert.equal(edited.currentInput, '1235');
    edited.handleBackspace();   // before the timed submit
});

test('a wrong code the server judged still counts, is logged and sounds wrong', async () => {
    const pin = makeLivePin([noAnswers['dropped request'](), status(422)]);
    pin.currentInput = '1234';
    await pin.handleEnter();
    await pin.handleEnter();
    assert.match(line(pin), /^Incorrect PIN/);
    assert.deepEqual([pin.attemptCount, pin.attempts.length], [1, 1]);
    assert.deepEqual(pin.sounds, ['reject']);
    assert.deepEqual(pin.refused, ['wrong_pin']);
});

test('a quick ENTER that fails before the timed submit is not sent again by the timer', async () => {
    const pin = makeLivePin([noAnswers['dropped request'](), { success: true }]);
    pin.currentInput = '123';
    pin.handleNumberInput('4');
    await pin.handleEnter();
    await new Promise(r => setTimeout(r, 350));
    assert.deepEqual(pin.sent, ['1234']);
    assert.equal(line(pin), NETWORK_LINE);
});

test('dusting after a failed check clears the code and its line; a failed dusting keeps its own line', async () => {
    const pin = makeLivePin([noAnswers['dropped request']()]);
    pin.currentInput = '1234';
    await pin.handleEnter();
    pin.applyDust(new Set(['1', '2']));
    assert.deepEqual([pin.currentInput, line(pin), pin.uncheckedEntry], ['', '', false]);

    const failed = makeLivePin([noAnswers['dropped request']()]);
    failed.currentInput = '1234';
    await failed.handleEnter();
    failed.showPinMessage('The dust does not take.', 'wrong');
    failed.handleBackspace();
    assert.equal(line(failed), 'The dust does not take.');
    assert.equal(failed.currentInput, '123');
});
