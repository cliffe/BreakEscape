// The opening-tap guard (minigames/framework/minigame-manager.js, OpenTapGuard): the second tap
// of a double tap on a locked station lands on the keypad that has just opened under the finger
// and must not type a digit (m07). Drives the real framework and the real PIN keypad in jsdom:
//  - the leftover tap (same spot, soon after) types nothing, and neither does its mouse twin;
//  - a quick deliberate press elsewhere types at once;
//  - a press at the same spot after the guard's window types;
//  - keyboard digits and keyboard or script clicks (detail 0) always type;
//  - the release of a press begun before the screen was shown does not type, on a screen
//    opened by the tap or by a timer, and the next fresh press does;
//  - a triple tap, a second finger, touchstart before pointerdown, mouse events made after the
//    finger lifts, and a cancelled press each do the right thing;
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
    'minigames/pin/pin-minigame.js', 'utils/lock-scope-refusal.js', 'utils/scroll-cue.js', 'utils/display-dashes.js', 'utils/escape-html.js',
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

const { MinigameFramework: FW, OPEN_TAP_MS, OPEN_TAP_PX, OPEN_TAP_MOUSE_PX, OPEN_TAP_CHAIN_MAX_MS } = await import(pathToFileURL(join(dir, 'minigames/framework/minigame-manager.js')).href);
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

function fire(target, type, { x = 0, y = 0, id = 1, detail = 1, pointerType = 'touch', named = false } = {}) {
    const Ctor = type.startsWith('key') ? w.KeyboardEvent : w.MouseEvent;
    const ev = new Ctor(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, detail, view: w });
    // named: a click that says which pointer made it, as current browsers do
    if (type.startsWith('pointer') || (named && type === 'click')) {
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

test('the third tap of a triple tap types nothing, and a run of taps is not ignored for ever', () => {
    closeAll();
    openingTap(100000, 200, 300);
    tap(key('4'), 100260, { x: 200, y: 300, id: 2 });
    tap(key('4'), 100520, { x: 201, y: 300, id: 3 });
    assert.equal(typed(), '', 'the third tap typed a digit');
    let at = 100520;
    while (at + 250 < 100000 + OPEN_TAP_CHAIN_MAX_MS) { at += 250; tap(key('4'), at, { x: 200, y: 300, id: at }); }
    assert.equal(typed(), '');
    tap(key('4'), 100000 + OPEN_TAP_CHAIN_MAX_MS + 10, { x: 200, y: 300, id: 4 });
    assert.equal(typed(), '4', 'the run was still ignored after its limit');
    closeAll();
});

test('a second finger pressing another key types while the leftover finger lifts', () => {
    closeAll();
    openingTap(110000, 200, 300);
    now = 110150;
    fire(key('4'), 'pointerdown', { x: 200, y: 300, id: 2 });
    now = 110170;
    fire(key('9'), 'pointerdown', { x: 350, y: 450, id: 3 });
    now = 110200;
    fire(key('4'), 'pointerup', { x: 200, y: 300, id: 2 });
    fire(key('4'), 'click', { x: 200, y: 300, id: 2, named: true });
    now = 110220;
    fire(key('9'), 'pointerup', { x: 350, y: 450, id: 3 });
    fire(key('9'), 'click', { x: 350, y: 450, id: 3, named: true });
    assert.equal(typed(), '9');
    closeAll();
});

test('a browser that sends touchstart before pointerdown is guarded too', () => {
    closeAll();
    now = 120000;
    fire(world, 'touchstart', { x: 200, y: 300 });
    FW.startMinigame('pin', null, pinParams());   // opened inside the touchstart
    now = 120002;
    fire(key('4'), 'pointerdown', { x: 200, y: 300, id: 2 });
    now = 120060;
    fire(key('4'), 'pointerup', { x: 200, y: 300, id: 2 });
    fire(key('4'), 'click', { x: 200, y: 300, id: 2 });
    assert.equal(typed(), '', 'the opening tap typed');
    now = 120200;
    const before = guard.swallowed;
    fire(key('4'), 'touchstart', { x: 200, y: 300 });
    assert.equal(guard.swallowed, before + 1, 'the second touchstart reached the screen');
    fire(key('4'), 'pointerdown', { x: 200, y: 300, id: 3 });
    now = 120260;
    fire(key('4'), 'pointerup', { x: 200, y: 300, id: 3 });
    fire(key('4'), 'click', { x: 200, y: 300, id: 3 });
    assert.equal(typed(), '');
    closeAll();
});

test('mouse events a touch makes after it lifts are ignored with it; a deliberate press keeps its own', () => {
    closeAll();
    openingTap(130000, 200, 300);
    const seen = [];
    const root = FW.currentMinigame.container;
    for (const type of ['mousedown', 'mouseup']) root.addEventListener(type, () => seen.push(type));
    now = 130150;
    fire(key('4'), 'pointerdown', { x: 200, y: 300, id: 2 });
    now = 130270;
    fire(key('4'), 'pointerup', { x: 200, y: 300, id: 2 });
    now = 130275;
    fire(key('4'), 'mousedown', { x: 200, y: 300 });
    fire(key('4'), 'mouseup', { x: 200, y: 300 });
    assert.deepEqual(seen, []);
    now = 130400;
    fire(key('9'), 'pointerdown', { x: 350, y: 450, id: 3 });
    fire(key('9'), 'pointerup', { x: 350, y: 450, id: 3 });
    fire(key('9'), 'mousedown', { x: 350, y: 450 });
    fire(key('9'), 'mouseup', { x: 350, y: 450 });
    assert.deepEqual(seen, ['mousedown', 'mouseup']);
    closeAll();
});

// ---- A screen that has just closed ----------------------------------------------------
// A button outside every screen, as the pause button under the laptop's X is
const outside = document.createElement('button');
document.body.appendChild(outside);
let outsideClicks = 0;
outside.addEventListener('click', () => { outsideClicks += 1; });

/** Open a pad (with no press) whose key 1 closes it on click, as an X does, and tap that. */
function openAndTapClose(at, params = {}) {
    closeAll();
    now = at - 5000;
    FW.startMinigame('pin', null, { ...pinParams(), ...params });
    const x = key('1');
    x.addEventListener('click', () => FW.endMinigame(false, null));
    tap(x, at, { x: 500, y: 40 });
    assert.equal(FW.currentMinigame, null, 'the tap on X closed the pad');
    outsideClicks = 0;
}

test('a double tap on X: the second tap does not press the button underneath', () => {
    openAndTapClose(200000);
    const before = guard.swallowed;
    tap(outside, 200160, { x: 502, y: 41, id: 2 });
    assert.equal(outsideClicks, 0);
    assert.ok(guard.swallowed > before);
});

test('after a close, a tap elsewhere passes at once', () => {
    openAndTapClose(210000);
    tap(outside, 210100, { x: 500 + OPEN_TAP_PX + 30, y: 40, id: 2 });
    assert.equal(outsideClicks, 1);
});

test('after a close, the same spot passes after 500 ms', () => {
    openAndTapClose(220000);
    tap(outside, 220000 + OPEN_TAP_MS + 20, { x: 500, y: 40, id: 2 });
    assert.equal(outsideClicks, 1);
});

test('after a close, keyboard and script clicks pass', () => {
    openAndTapClose(225000);
    now = 225100;
    fire(outside, 'click', { x: 500, y: 40, detail: 0 });
    outside.click();
    assert.equal(outsideClicks, 2);
});

test('closing by keyboard guards nothing', () => {
    closeAll();
    now = 230000;
    FW.startMinigame('pin', null, pinParams());
    now = 235000;
    closeAll();
    assert.equal(guard.armed, null);
    outsideClicks = 0;
    tap(outside, 235050, { x: 500, y: 40, id: 2 });
    assert.equal(outsideClicks, 1);
});

test('a different finger held down elsewhere keeps its click, even after the ignored tap', () => {
    closeAll();
    now = 240000;
    FW.startMinigame('pin', null, pinParams());
    const x = key('1');
    x.addEventListener('click', () => FW.endMinigame(false, null));
    now = 244900;
    fire(outside, 'pointerdown', { x: 100, y: 500, id: 20 });
    tap(x, 245000, { x: 500, y: 40, id: 21 });
    assert.equal(FW.currentMinigame, null);
    outsideClicks = 0;
    tap(outside, 245150, { x: 500, y: 40, id: 22 });
    assert.equal(outsideClicks, 0, 'the second tap of the double tap');
    now = 245300;
    fire(outside, 'pointerup', { x: 100, y: 500, id: 20 });
    fire(outside, 'click', { x: 100, y: 500, id: 20, named: true });
    assert.equal(outsideClicks, 1, 'the held finger lost its click');
});

test('a screen opened straight after a close still gets its own guard', () => {
    openAndTapClose(250000);
    openingTap(251000, 200, 300);
    assert.ok(!guard.armed.anywhere);
    tap(key('4'), 251150, { x: 200, y: 300, id: 2 });
    assert.equal(typed(), '');
    outsideClicks = 0;
    tap(outside, 251200, { x: 200, y: 300, id: 3 });
    assert.equal(outsideClicks, 1, 'an open screen guards only itself');
    closeAll();
});

test('a scene that opted out leaves nothing behind when it closes', () => {
    openAndTapClose(260000, { openTapGuard: false });
    assert.equal(guard.armed, null);
    tap(outside, 260150, { x: 500, y: 40, id: 2 });
    assert.equal(outsideClicks, 1);
});

test('a cancelled leftover press (a scroll) leaves the next click alone', () => {
    closeAll();
    openingTap(140000, 200, 300);
    now = 140150;
    fire(key('4'), 'pointerdown', { x: 200, y: 300, id: 2 });
    now = 140200;
    fire(key('4'), 'pointercancel', { x: 200, y: 300, id: 2 });
    tap(key('8'), 140300, { x: 350, y: 300, id: 3 });
    assert.equal(typed(), '8');
    closeAll();
});

test('a mouse press just off the opening spot is deliberate', () => {
    closeAll();
    openingTap(150000, 200, 300, '4', { pointerType: 'mouse' });
    tap(key('4'), 150200, { x: 200 + OPEN_TAP_MOUSE_PX + 3, y: 300, pointerType: 'mouse' });
    assert.equal(typed(), '4');
    closeAll();
});

test('a run of taps that moves off the opening spot is deliberate', () => {
    closeAll();
    openingTap(160000, 200, 300);
    tap(key('4'), 160200, { x: 240, y: 300, id: 2 });
    assert.equal(typed(), '', 'still on the opening spot');
    tap(key('5'), 160400, { x: 280, y: 300, id: 3 });
    assert.equal(typed(), '5');
    closeAll();
});

test('a mouse release the game is waiting for gets through a leftover finger tap', () => {
    closeAll();
    openingTap(170000, 200, 300);
    const seen = [];
    const root = FW.currentMinigame.container;
    for (const type of ['mousedown', 'mouseup']) root.addEventListener(type, () => seen.push(type));
    now = 170100;
    fire(key('9'), 'pointerdown', { x: 350, y: 450, id: 1, pointerType: 'mouse' });
    fire(key('9'), 'mousedown', { x: 350, y: 450 });
    now = 170200;
    fire(key('4'), 'pointerdown', { x: 200, y: 300, id: 2 });
    fire(key('9'), 'mouseup', { x: 350, y: 450 });
    assert.deepEqual(seen, ['mousedown', 'mouseup']);
    closeAll();
});
