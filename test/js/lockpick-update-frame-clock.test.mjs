// The real LockpickingMinigamePhaser.update() starts the frame clock and lifts the held pin;
// leaving key mode resets the clock. Run with: node test/js/lockpick-update-frame-clock.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(),
    construct: () => anything()
});
globalThis.AudioContext = window.AudioContext = function () { return anything(); };
globalThis.Audio = window.Audio = globalThis.AudioContext;
globalThis.Phaser = { Scale: { FIT: 3, NONE: 0, CENTER_BOTH: 1, NO_CENTER: 0 } };

const here = dirname(fileURLToPath(import.meta.url));
const mjs = (f) => import(pathToFileURL(join(here, '../../public/break_escape/js/minigames/lockpicking', f)).href);
const { LockpickingMinigamePhaser } = await mjs('lockpicking-game-phaser.js');
const { PinManagement } = await mjs('pin-management.js');

function fake(keyMode) {
    const calls = [];
    const g = Object.create(LockpickingMinigamePhaser.prototype);
    g.keyMode = keyMode;
    g.lockState = { currentPin: {}, tensionApplied: false };
    g.gameState = { mouseDown: true };
    g.pinMgmt = {
        _lastFrameAt: 123,
        beginFrame: () => calls.push('beginFrame'),
        liftPin: () => calls.push('liftPin'),
        applyGravity: () => calls.push('applyGravity'),
        checkAllPinsCorrect: () => calls.push('check')
    };
    return { g, calls };
}

test('update() reads the frame clock before lifting the held pin', () => {
    const { g, calls } = fake(false);
    g.update();
    assert.deepEqual(calls.slice(0, 2), ['beginFrame', 'liftPin']);
});

test('update() in key mode does nothing but reset the frame clock', () => {
    const { g, calls } = fake(true);
    g.update();
    assert.deepEqual(calls, []);
    assert.equal(g.pinMgmt._lastFrameAt, null);
});

test('a pin still held when the lock opens never turns overpicked', () => {
    const run = (isActive) => {
        const messages = [];
        // A set pin whose key pin is at the shear line, held past the 500 ms overpick limit
        const pin = { index: 0, isSet: true, isOverpicked: false, driverPinLength: 50, keyPinLength: 30, keyPinHeight: 45, currentHeight: 45, overpickingTimer: Date.now() - 5000 };
        const parent = new Proxy({
            lockState: { currentPin: pin, tensionApplied: true },
            gameState: { mouseDown: true, isActive },
            pins: [pin], pinCount: 1, liftSpeed: 1, sounds: {},
            keyInsertion: { updateFeedback: (m) => messages.push(m) }
        }, { get: (t, k) => (k in t ? t[k] : anything()) });
        const mgmt = new PinManagement(parent);
        try { mgmt.liftPin(); } catch { /* drawing stubs */ }
        return { pin, messages };
    };
    const picking = run(true);
    assert.equal(picking.pin.isOverpicked, true, 'while picking, holding on overpicks');
    const open = run(false);
    assert.equal(open.pin.isOverpicked, false);
    assert.deepEqual(open.messages, []);
});
