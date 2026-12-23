// The opening-tap guard (minigames/framework/minigame-manager.js, OpenTapGuard): the second tap
// of a double tap on a locked station lands on the keypad that has just opened under the finger
// and must not type a digit (m07). Drives the real framework and the real PIN keypad in jsdom:
//  - the leftover tap (same spot, soon after) types nothing, and neither does its mouse twin;
//  - a quick deliberate press elsewhere types at once;
//  - a press at the same spot after the guard's window types;
//  - keyboard digits and keyboard or script clicks (detail 0) always type;
//  - the release of a press begun before the screen was shown does not type, on a screen
//    opened by the tap or by a timer, and the next fresh press does;
//  - a scene that opts out, and the next screen opened after a close, behave as expected.
// Run with: node test/js/open-tap-guard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'open-tap-guard-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/pin/pin-minigame.js', 'utils/lock-scope-refusal.js', 'utils/display-dashes.js', 'utils/escape-html.js',
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body><div id="world"></div></body>', { pretendToBeVisual: true });
const w = dom.window;
globalThis.window = w;
globalThis.document = w.document;
for (const k of ['HTMLElement', 'Element', 'Node', 'MouseEvent', 'KeyboardEvent', 'Event', 'getComputedStyle', 'requestAnimationFrame']) {
    if (globalThis[k] === undefined && w[k] !== undefined) globalThis[k] = typeof w[k] === 'function' && k === 'getComputedStyle' ? w[k].bind(w) : w[k];
}
w.breakEscapeConfig = { gameId: 1 };
w.ApiClient = {};
// The keyboard pause and resume the framework calls (core/player.js in the game)
w.pauseKeyboardInput = () => {};
w.resumeKeyboardInput = () => {};

const { MinigameFramework: FW, OPEN_TAP_MS, OPEN_TAP_PX } = await import(pathToFileURL(join(dir, 'minigames/framework/minigame-manager.js')).href);
const { PinMinigame } = await import(pathToFileURL(join(dir, 'minigames/pin/pin-minigame.js')).href);
FW.registerScene('pin', PinMinigame);
FW.init(null);

// jsdom never makes trusted events: the guard is told to trust the ones this test dispatches,
// and its clock is the test's
const guard = FW.openTapGuard;
guard.trusts = () => true;
let now = 10000;
guard.now = () => now;

const world = document.getElementById('world');
// A new lock each time: the pad keeps a lock's typed digits across a reopen
let lockN = 0;
const pinParams = () => ({ correctPin: null, pinLength: 4, type: 'object', lockable: { scenarioData: { id: `station_${++lockN}` } }, title: 'Station' });
let openOnPress = false;
// The world's press opens the keypad there and then, as Phaser's pointerdown does
world.addEventListener('pointerdown', () => { if (openOnPress && !FW.currentMinigame) FW.startMinigame('pin', null, pinParams()); });

function fire(target, type, { x = 0, y = 0, id = 1, detail = 1, pointerType = 'touch' } = {}) {
    const Ctor = type.startsWith('key') ? w.KeyboardEvent : w.MouseEvent;
    const ev = new Ctor(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, detail, view: w });
    if (type.startsWith('pointer')) {
        Object.defineProperty(ev, 'pointerId', { value: id });
        Object.defineProperty(ev, 'pointerType', { value: pointerType });
    }
    target.dispatchEvent(ev);
    return ev;
}
const key = (digit) => FW.currentMinigame.container.querySelector(`.pin-minigame-key[data-number="${digit}"]`);
const typed = () => FW.currentMinigame.currentInput;

/** A whole tap: press, release, then the click the browser makes, all on one element. */
function tap(target, at, opts = {}) {
    now = at;
    fire(target, 'pointerdown', opts);
    if ((opts.pointerType || 'touch') === 'touch') fire(target, 'touchstart', opts); else fire(target, 'mousedown', opts);
    now = at + 60;
    fire(target, 'pointerup', opts);
    fire(target, 'click', opts);
}

/** The first tap of a double tap on the station: it opens the keypad; the finger lifts on the new key. */
function openingTap(at, x, y, under = '4', opts = {}) {
    openOnPress = true;
    now = at;
    fire(world, 'pointerdown', { x, y, ...opts });
    openOnPress = false;
    assert.ok(FW.currentMinigame, 'the press opened the keypad');
    now = at + 60;
    fire(key(under), 'pointerup', { x, y, ...opts });   // Phaser cancelled the touch, so no click
}

function closeAll() {
    if (FW.currentMinigame) FW.endMinigame(false, null);
    openOnPress = false;
}

test('the leftover tap of a double tap types nothing', () => {
    closeAll();   // a failed test above may have left its pad open
    openingTap(10000, 200, 300);
    tap(key('4'), 10150, { x: 203, y: 302 });
    assert.equal(typed(), '', 'the second tap of the double tap typed a digit');
    assert.ok(guard.swallowed > 0);
    closeAll();
});

test('a mouse double click types nothing either (detail 2, mousedown path)', () => {
    closeAll();   // a failed test above may have left its pad open
    openingTap(20000, 200, 300, '4', { pointerType: 'mouse' });
    now = 20180;
    fire(key('4'), 'pointerdown', { x: 200, y: 300, pointerType: 'mouse', detail: 2 });
    fire(key('4'), 'mousedown', { x: 200, y: 300, detail: 2 });
    now = 20230;
    fire(key('4'), 'pointerup', { x: 200, y: 300, pointerType: 'mouse', detail: 2 });
    fire(key('4'), 'click', { x: 200, y: 300, detail: 2 });
    fire(key('4'), 'dblclick', { x: 200, y: 300, detail: 2 });
    assert.equal(typed(), '');
    closeAll();
});

test('a quick deliberate press elsewhere on the new screen types at once', () => {
    closeAll();   // a failed test above may have left its pad open
    openingTap(30000, 200, 300);
    tap(key('7'), 30120, { x: 200 + OPEN_TAP_PX + 30, y: 300, id: 2 });
    assert.equal(typed(), '7');
    closeAll();
});

test('a press at the same spot after the guard window types', () => {
    closeAll();   // a failed test above may have left its pad open
    openingTap(40000, 200, 300);
    tap(key('4'), 40000 + OPEN_TAP_MS + 20, { x: 200, y: 300, id: 3 });
    assert.equal(typed(), '4');
    closeAll();
});

test('keyboard digits and keyboard or script clicks (detail 0) are never swallowed', () => {
    closeAll();   // a failed test above may have left its pad open
    openingTap(50000, 200, 300);
    now = 50100;
    const kd = new w.KeyboardEvent('keydown', { key: '4', bubbles: true, cancelable: true });
    document.body.dispatchEvent(kd);
    assert.equal(typed(), '4', 'a keyboard digit inside the window was lost');
    // Enter or Space on a focused key: a click with detail 0, even inside the window at the same spot
    now = 50150;
    fire(key('5'), 'click', { x: 200, y: 300, detail: 0 });
    assert.equal(typed(), '45');
    key('6').click();   // element.click(), as tests and assistive technology do
    assert.equal(typed(), '456');
    closeAll();
});

test('the release of a press begun before the screen opened does not type, then a fresh press does', () => {
    closeAll();   // a failed test above may have left its pad open
    // The finger is down on the world; the keypad opens a moment later (a timer, a dialogue line)
    now = 60000;
    fire(world, 'pointerdown', { x: 200, y: 300, id: 7 });
    now = 62000;
    FW.startMinigame('pin', null, pinParams());
    now = 62100;
    fire(key('4'), 'pointerup', { x: 200, y: 300, id: 7 });
    fire(key('4'), 'click', { x: 200, y: 300, id: 7 });
    assert.equal(typed(), '', 'the held press typed on release');
    // Not the opening tap's leftover: the press was 2 s before, so the same spot works now
    tap(key('4'), 62200, { x: 200, y: 300, id: 8 });
    assert.equal(typed(), '4');
    closeAll();
});

test('the click of the opening press itself, landing on the new key, types nothing', () => {
    closeAll();   // a failed test above may have left its pad open
    openOnPress = true;
    now = 70000;
    fire(world, 'pointerdown', { x: 200, y: 300, id: 9, pointerType: 'mouse' });
    openOnPress = false;
    now = 70050;
    fire(key('4'), 'pointerup', { x: 200, y: 300, id: 9, pointerType: 'mouse' });
    fire(key('4'), 'click', { x: 200, y: 300, id: 9 });
    assert.equal(typed(), '');
    closeAll();
});

test('nothing is held back once the screen closes, and a scene can opt out', () => {
    closeAll();   // a failed test above may have left its pad open
    openingTap(80000, 200, 300);
    closeAll();
    assert.equal(guard.armed, null, 'the close disarmed the guard');
    // Opted out: the same leftover tap types (the scene handles its own presses)
    now = 90000;
    fire(world, 'pointerdown', { x: 200, y: 300, id: 10 });
    FW.startMinigame('pin', null, { ...pinParams(), openTapGuard: false });
    fire(key('4'), 'pointerup', { x: 200, y: 300, id: 10 });
    tap(key('4'), 90100, { x: 200, y: 300, id: 11 });
    assert.equal(typed(), '4');
    closeAll();
});
