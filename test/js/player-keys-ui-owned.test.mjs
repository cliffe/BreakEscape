// Player game keys leave the interface's keys alone (UI consoles 2 merge, coordinator fix).
// Space (and the arrows) must not jump or have preventDefault called while a minigame is open
// or the focus is on a button, input, textarea, select or contenteditable; in the world Space
// still jumps. player.js's real setupKeyboardInput is lifted from its source.
// Run with: bin/test-js test/js/player-keys-ui-owned.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const playerSrc = readFileSync(join(here, '../../public/break_escape/js/core/player.js'), 'utf8');
const grab = (re) => playerSrc.match(re)[0];
const setupSrc = grab(/function setupKeyboardInput\(\) \{[\s\S]*?\n\}/);
const clearSrc = grab(/function clearKeyboardMovement\(\) \{[\s\S]*?\n\}/);
const uiSrc = grab(/const FOCUSABLE_CONTROL = [^\n]*\n[\s\S]*?\nfunction keysBelongToUi\(event\) \{[\s\S]*?\n\}/);

const dom = new JSDOM('<!doctype html><body><canvas id="game"></canvas><button id="b">b</button>' +
    '<input id="i"><textarea id="t"></textarea><select id="s"></select>' +
    '<div id="ce" contenteditable="true"><span id="ce-in">x</span></div></body>', { pretendToBeVisual: true });
const { window, document } = dom.window;
window.__jumps = 0;
window.createPlayerJump = () => { window.__jumps++; };
window.playerCombat = { attack() {}, startBlock() {}, endBlock() {} };

const keys = new Function('openModalCount', 'window', 'document', `
    let keyboardPaused = false; let isKeyboardMoving = false;
    const keyboardInput = { up: false, down: false, left: false, right: false, space: false, shift: false };
    const console = { log() {} };
    ${clearSrc}
    ${uiSrc}
    ${setupSrc}
    setupKeyboardInput();
    return { state: () => ({ ...keyboardInput }), keyWalking: () => isKeyboardMoving };`)(() => 0, window, document);

function press(type, key, target) {
    const ev = new window.KeyboardEvent(type, { key, bubbles: true, cancelable: true });
    target.dispatchEvent(ev);
    return ev;
}

test('in the world, Space still jumps and is consumed', () => {
    window.MinigameFramework = undefined;
    window.__jumps = 0;
    const down = press('keydown', ' ', document.getElementById('game'));
    assert.equal(window.__jumps, 1);
    assert.equal(down.defaultPrevented, true);
    assert.equal(keys.state().space, true);
    const up = press('keyup', ' ', document.getElementById('game'));
    assert.equal(up.defaultPrevented, true);
    assert.equal(keys.state().space, false);
});

test('with a minigame open, Space and the arrows are left to the minigame', () => {
    window.MinigameFramework = { currentMinigame: {} };
    window.__jumps = 0;
    for (const key of [' ', 'ArrowLeft']) {
        const down = press('keydown', key, document.body);
        const up = press('keyup', key, document.body);
        assert.equal(down.defaultPrevented, false, `${key} keydown not cancelled`);
        assert.equal(up.defaultPrevented, false, `${key} keyup not cancelled`);
    }
    assert.equal(window.__jumps, 0, 'no jump behind the scene');
    assert.deepEqual(keys.state(), { up: false, down: false, left: false, right: false, space: false, shift: false });
});

test('a focused button, input, textarea, select or contenteditable keeps Space', () => {
    window.MinigameFramework = undefined;
    window.__jumps = 0;
    for (const id of ['b', 'i', 't', 's', 'ce', 'ce-in']) {
        const el = document.getElementById(id);
        const down = press('keydown', ' ', el);
        const up = press('keyup', ' ', el);
        assert.equal(down.defaultPrevented, false, `${id} keydown not cancelled`);
        assert.equal(up.defaultPrevented, false, `${id} keyup not cancelled`);
    }
    assert.equal(window.__jumps, 0, 'no jump from a control');
});

// m04 R4 (M5): a player clicked a HUD button (the objectives toggle), the button kept the focus,
// and every F after that was dropped with no sign: 175 punches on a calm Relay did nothing. A
// focused button or link uses only Space and Enter, so the game keys go to the player; a text
// field, select or contenteditable still keeps every key.
test('a focused button passes F, Q, E and the walk keys to the game', () => {
    window.MinigameFramework = undefined;
    const calls = [];
    window.playerCombat = { attack() { calls.push('f'); }, startBlock() { calls.push('q'); }, endBlock() {} };
    window.tryInteractWithNearest = () => calls.push('e');
    const b = document.getElementById('b');
    for (const key of ['f', 'q', 'e']) {
        const down = press('keydown', key, b);
        assert.equal(down.defaultPrevented, true, `${key} taken by the game`);
        press('keyup', key, b);
    }
    assert.deepEqual(calls, ['f', 'q', 'e']);
    press('keydown', 'w', b);
    assert.equal(keys.state().up, true, 'W walks with a button focused');
    press('keyup', 'w', b);
    assert.equal(keys.state().up, false, 'and lets go on keyup');
    press('keydown', 'ArrowLeft', b);
    assert.equal(keys.state().left, true, 'an arrow walks too');
    press('keyup', 'ArrowLeft', b);
    assert.equal(keys.state().left, false);
});

// E acts on what is near now, so the far thing waiting behind an opening door is given up first (door-walk-in.js)
test('E drops the carried onward target before it interacts', () => {
    window.MinigameFramework = undefined;
    const calls = [];
    window.doorWalkDropOnward = () => calls.push('drop');
    window.tryInteractWithNearest = () => calls.push('e');
    press('keydown', 'e', document.body);
    press('keyup', 'e', document.body);
    delete window.doorWalkDropOnward;
    assert.deepEqual(calls, ['drop', 'e']);
});

test('a focused button keeps Enter, and a key its widget already took', () => {
    window.MinigameFramework = undefined;
    const b = document.getElementById('b');
    const enter = press('keydown', 'Enter', b);
    assert.equal(enter.defaultPrevented, false, 'Enter left to the button');
    const take = (e) => e.preventDefault();
    b.addEventListener('keydown', take);
    press('keydown', 'ArrowDown', b);
    assert.equal(keys.state().down, false, 'a widget that took the arrow keeps it');
    b.removeEventListener('keydown', take);
    press('keyup', 'ArrowDown', b);
});

test('a text field, select or contenteditable still keeps F and the walk keys', () => {
    window.MinigameFramework = undefined;
    const calls = [];
    window.playerCombat = { attack() { calls.push('f'); }, startBlock() {}, endBlock() {} };
    for (const id of ['i', 't', 's', 'ce', 'ce-in']) {
        const el = document.getElementById(id);
        const f = press('keydown', 'f', el);
        assert.equal(f.defaultPrevented, false, `${id}: F types`);
        press('keydown', 'w', el);
        assert.equal(keys.state().up, false, `${id}: W types, no walk`);
        press('keyup', 'w', el);
        press('keyup', 'f', el);
    }
    assert.deepEqual(calls, []);
});

// BE0 (m04 R4 M5 review ask): Tab and Escape are never game keys, so keyboard navigation and
// closing still work from a focused HUD button, and with a minigame open.
test('Tab and Escape are left alone from a focused button and with a minigame open', () => {
    const b = document.getElementById('b');
    for (const mg of [undefined, { currentMinigame: {} }]) {
        window.MinigameFramework = mg;
        for (const key of ['Tab', 'Escape']) {
            for (const target of [b, document.body]) {
                const down = press('keydown', key, target);
                const up = press('keyup', key, target);
                assert.equal(down.defaultPrevented, false, `${key} keydown free (minigame: ${!!mg})`);
                assert.equal(up.defaultPrevented, false, `${key} keyup free (minigame: ${!!mg})`);
            }
        }
    }
    window.MinigameFramework = undefined;
    assert.deepEqual(keys.state(), { up: false, down: false, left: false, right: false, space: false, shift: false });
});

// BL1: alt-tab (or a click into the VM console) never delivers the keyups
function blurWithPlayer() {
    const velocities = [];
    window.player = { body: { setVelocity: (x, y) => velocities.push([x, y]) } };
    window.dispatchEvent(new window.Event('blur'));
    delete window.player;
    return velocities;
}

test('losing the window lets go of held keys and stops the walk they drove', () => {
    window.MinigameFramework = undefined;
    const canvas = document.getElementById('game');
    press('keydown', 'ArrowRight', canvas);
    press('keydown', 'Shift', canvas);
    assert.equal(keys.keyWalking(), true);
    assert.deepEqual(blurWithPlayer(), [[0, 0]]);
    assert.equal(keys.keyWalking(), false);
    assert.deepEqual(keys.state(), { up: false, down: false, left: false, right: false, space: false, shift: false });
});

test('losing the window leaves a click walk going (no key held)', () => {
    assert.equal(keys.keyWalking(), false);
    assert.deepEqual(blurWithPlayer(), []);
});
