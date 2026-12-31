// A keypad lock's opt-in wrongPinHint follows the per-attempt "Incorrect PIN" line, on its own line.
// Without it (lockedHint is ignored here) the line is unchanged. Run with: bin/test-js test/js/pin-wrong-pin-hint.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public/break_escape');
const root = mkdtempSync(join(tmpdir(), 'pin-hint-'));
const dir = join(root, 'minigames');
mkdirSync(join(dir, 'pin'), { recursive: true });
mkdirSync(join(root, 'utils'));
writeFileSync(join(root, 'utils', 'lock-scope-refusal.js'), readFileSync(join(pub, 'js/utils/lock-scope-refusal.js'), 'utf8'));
writeFileSync(join(root, 'utils', 'scroll-cue.js'), readFileSync(join(pub, 'js/utils/scroll-cue.js'), 'utf8'));
mkdirSync(join(dir, 'framework'));
writeFileSync(join(dir, 'framework', 'base-minigame.js'), `
export class MinigameScene {
    constructor(container, params) { this.container = container; this.params = params; }
    showFailure() {}
    showSuccess() {}
    getTestState() { return {}; }
}
`);
writeFileSync(join(root, 'package.json'), '{"type":"module"}');
writeFileSync(join(dir, 'pin', 'pin-minigame.mjs'), readFileSync(join(pub, 'js/minigames/pin/pin-minigame.js'), 'utf8'));
globalThis.window = { breakEscapeConfig: { gameId: 1 } };
globalThis.document = { createElement: () => ({ className: '', textContent: '' }) };
const { PinMinigame } = await import(pathToFileURL(join(dir, 'pin', 'pin-minigame.mjs')).href);

function failWith(lockable, { attempts = 1, max = 5 } = {}) {
    const pin = new PinMinigame({}, { correctPin: null, pinLength: 4, maxAttempts: max, type: 'safe', lockable });
    pin.displayElement = { classList: { add() {}, remove() {} }, textContent: '' };
    pin.messageLineElement = {
        own: '', kids: [], className: '',
        get textContent() { return this.own + this.kids.map(k => k.textContent).join(''); },
        set textContent(v) { this.own = v; this.kids = []; },
        appendChild(k) { this.kids.push(k); }
    };
    pin.attemptCount = attempts;
    pin.handleFailure();
    return pin.messageLineElement.textContent;
}

test('a wrongPinHint on the lock follows the attempts line, on its own line', () => {
    const hint = 'The notice board lists who holds what.';
    assert.equal(failWith({ scenarioData: { wrongPinHint: hint } }), `Incorrect PIN. 4 attempts remaining.\n${hint}`);
    assert.equal(failWith({ wrongPinHint: hint }), `Incorrect PIN. 4 attempts remaining.\n${hint}`);
    // A door pad's lockable is the door sprite: the hint lives on its doorProperties (m10 blind R1 m1)
    assert.equal(failWith({ doorProperties: { wrongPinHint: hint } }), `Incorrect PIN. 4 attempts remaining.\n${hint}`);
});

test('without a wrongPinHint the line is identical to main, even when lockedHint is set', () => {
    assert.equal(failWith({ scenarioData: {} }), 'Incorrect PIN. 4 attempts remaining.');
    assert.equal(failWith(undefined), 'Incorrect PIN. 4 attempts remaining.');
    assert.equal(failWith({ scenarioData: { lockedHint: 'x' }, lockedHint: 'y' }), 'Incorrect PIN. 4 attempts remaining.');
});

test('the message row keeps the newline (pre-line) so the hint sits under the verdict', () => {
    const css = readFileSync(join(pub, 'css/pin.css'), 'utf8');
    const m = css.match(/\.pin-minigame-message \{([^}]*)\}/);
    assert.match(m[1], /white-space:\s*pre-line/);
    assert.doesNotMatch(m[1], /max-height|overflow:\s*hidden/, 'the row grows with the hint, nothing clips');
});

// Tough promises no hints (display-settings.js: hintLayers false, published as window.beHintLayers).
const fakeLine = () => ({
    own: '', kids: [], className: '',
    get textContent() { return this.own + this.kids.map(k => k.textContent).join(''); },
    set textContent(v) { this.own = v; this.kids = []; },
    appendChild(k) { this.kids.push(k); }
});

function withHintLayers(value, fn) {
    const had = 'beHintLayers' in window, old = window.beHintLayers;
    if (value === undefined) delete window.beHintLayers; else window.beHintLayers = value;
    try { return fn(); } finally { if (had) window.beHintLayers = old; else delete window.beHintLayers; }
}

const hint = 'Siobhan set this code.';

test('hintLayers false: the verdict shows without the wrongPinHint', () => {
    withHintLayers(false, () => {
        assert.equal(failWith({ scenarioData: { wrongPinHint: hint } }), 'Incorrect PIN. 4 attempts remaining.');
        assert.equal(failWith({ doorProperties: { wrongPinHint: hint } }), 'Incorrect PIN. 4 attempts remaining.');
    });
});

test('hintLayers undefined or true: the hint shows exactly as before', () => {
    for (const v of [undefined, true]) {
        withHintLayers(v, () => {
            assert.equal(failWith({ scenarioData: { wrongPinHint: hint } }), `Incorrect PIN. 4 attempts remaining.\n${hint}`, String(v));
        });
    }
});

test('hintLayers false with the cracker: the longer cracker verdict, and no room kept for a hint', () => {
    const pad = () => {
        const pin = new PinMinigame({}, { pinLength: 4, hasPinCracker: true, type: 'safe', lockable: { scenarioData: { wrongPinHint: hint } } });
        pin.messageSizerElement = fakeLine();
        pin.sizeMessageSlot();
        return pin;
    };
    withHintLayers(false, () => {
        const pin = pad();
        assert.deepEqual(pin.wrongPinParts(Infinity), { verdict: "Incorrect PIN. Read the cracker's lights and try again.", hint: '' });
        assert.equal(pin.messageSizerElement.textContent, "Incorrect PIN. Read the cracker's lights and try again.");
    });
    for (const v of [undefined, true]) {
        withHintLayers(v, () => {
            assert.deepEqual(pad().wrongPinParts(Infinity), { verdict: 'Incorrect PIN.', hint });
            assert.equal(pad().messageSizerElement.textContent, `Incorrect PIN.\n${hint}`);
        });
    }
});

test('the setting is read at the wrong PIN, so a Menu change applies at once', () => {
    const pin = new PinMinigame({}, { pinLength: 4, maxAttempts: 5, type: 'safe', lockable: { wrongPinHint: hint } });
    pin.displayElement = { classList: { add() {}, remove() {} }, textContent: '' };
    pin.messageLineElement = fakeLine();
    pin.messageSizerElement = fakeLine();
    withHintLayers(true, () => { pin.attemptCount = 1; pin.handleFailure(); });
    assert.equal(pin.messageLineElement.textContent, `Incorrect PIN. 4 attempts remaining.\n${hint}`);
    withHintLayers(false, () => { pin.attemptCount = 2; pin.handleFailure(); });
    assert.equal(pin.messageLineElement.textContent, 'Incorrect PIN. 3 attempts remaining.');
    assert.equal(pin.messageSizerElement.textContent, 'Incorrect PIN. 4 attempts remaining.', 'the reserved space drops the hint too');
});

test('cracker fitted, lights switched off: the verdict does not send the player to them', () => {
    const pad = (lockable = {}, extra = {}) => {
        const pin = new PinMinigame({}, { pinLength: 4, hasPinCracker: true, type: 'safe', lockable, ...extra });
        pin.infoLeakToggleElement = { checked: false };
        return pin;
    };
    assert.deepEqual(pad().wrongPinParts(Infinity), { verdict: 'Incorrect PIN. Try again.', hint: '' });
    assert.deepEqual(pad({ wrongPinHint: hint }).wrongPinParts(Infinity), { verdict: 'Incorrect PIN.', hint });
    assert.equal(pad().wrongPinParts(3).verdict, 'Incorrect PIN. 3 attempts remaining.');
    // the space kept is for the longer line, so switching the lights moves nothing
    const pin = pad();
    pin.messageSizerElement = fakeLine();
    pin.sizeMessageSlot();
    assert.equal(pin.messageSizerElement.textContent, "Incorrect PIN. Read the cracker's lights and try again.");
});
