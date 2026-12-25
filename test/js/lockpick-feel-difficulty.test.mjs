// The 'feel' lock difficulty: the yellow binding-order glow is off, so the player finds the
// binding pin by touch. The green shear-line band and normal lift speed stay. Every other
// difficulty word plays as before. Run with: node test/js/lockpick-feel-difficulty.test.mjs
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
const { PinManagement, pressedPinTint } = await mjs('pin-management.js');
const { ToolManager } = await mjs('tool-manager.js');

const make = (params) => new LockpickingMinigamePhaser(document.createElement('div'), { pinCount: 4, ...params });

test('feel turns the binding glow off and keeps the shear band and normal lift speed', () => {
    const g = make({ difficulty: 'feel' });
    assert.equal(g.highlightBindingOrder, false);
    assert.equal(g.highlightPinAlignment, true);
    assert.equal(g.liftSpeed, 1);
});

test('every other difficulty keeps both glows; hard keeps its faster lift', () => {
    for (const d of ['tutorial', 'easy', 'medium', 'hard', undefined]) {
        const g = make({ difficulty: d });
        assert.equal(g.highlightBindingOrder, true, String(d));
        assert.equal(g.highlightPinAlignment, true, String(d));
        assert.equal(g.liftSpeed, d === 'hard' ? 1.2 : 1, String(d));
    }
});

test('an explicit highlightBindingOrder param still wins over the difficulty word', () => {
    assert.equal(make({ difficulty: 'feel', highlightBindingOrder: true }).highlightBindingOrder, true);
    assert.equal(make({ difficulty: 'hard', highlightBindingOrder: false }).highlightBindingOrder, false);
});

// A real PinManagement.updateBindingPins with tension on: the next pin glows yellow only with the glow on.
function bindingGlowShown(highlightBindingOrder) {
    const made = [];
    const pins = [0, 1, 2].map((i) => ({
        index: i, binding: i, isSet: false,
        container: { addAt() {}, getIndex: () => 0 }
    }));
    const parent = {
        highlightBindingOrder,
        pinCount: pins.length,
        pins,
        lockState: { tensionApplied: true },
        scene: { add: { graphics: () => { const gr = { visible: false, fillStyle() {}, fillRect() {}, setVisible(v) { this.visible = v; return this; } }; made.push(gr); return gr; } } }
    };
    const pm = Object.create(PinManagement.prototype);
    pm.parent = parent;
    pm.updateBindingPins();
    return pins.some((p) => p.bindingHighlight && p.bindingHighlight.visible);
}

test('with tension on, the yellow binding glow shows on a normal lock and never on a feel lock', () => {
    assert.equal(bindingGlowShown(true), true);
    assert.equal(bindingGlowShown(false), false);
});

test('switching back from a key shows the line that matches the glow', () => {
    for (const [glow, want] of [[true, /binding order/], [false, /binding pin stays up/]]) {
        const said = [];
        const parent = {
            highlightBindingOrder: glow,
            keyInsertion: { updateFeedback: (t) => said.push(t) },
            lockConfig: { resetPinsToOriginalPositions() {} },
            lockLabels: { _hidden: true, syncLeaders() {} }
        };
        const tm = Object.create(ToolManager.prototype);
        tm.parent = parent;
        tm.replaceModeRow = () => {};
        tm.switchToPickMode();
        assert.equal(said.length, 1, String(glow));
        assert.match(said[0], want);
    }
});

test('a pressed pin is tinted white on a feel lock and stays yellow on every other lock', () => {
    assert.deepEqual(pressedPinTint('feel'), { color: 0xffffff, alpha: 0.25 });
    for (const d of ['tutorial', 'easy', 'medium', 'hard', undefined]) {
        assert.deepEqual(pressedPinTint(d), { color: 0xffff00, alpha: 0.3 }, String(d));
    }
});
