// The minigame shell's close behaviour (UX slice 7): no Cancel beside the X unless a scene
// keeps one (MinigameScene.keepsCancelButton), the X placed inside the frame
// (closeInsideFrame, placeCloseButton) and the frame watcher removed on cleanup. Also the
// infusion pump's whole-number zoom (slice 7 R2 M2). The real modules run against jsdom.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(),
    construct: () => anything()
});
const FakeAudioContext = function () { return anything(); };
globalThis.AudioContext = window.AudioContext = FakeAudioContext;
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

const { MinigameScene } = await imp('minigames/framework/base-minigame.js');
const { InfusionPumpMinigame, STACK_W } = await imp('minigames/infusion-pump/infusion-pump-minigame.js');

function fresh() {
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = undefined;
    return document.getElementById('mg');
}

// complete() is recorded rather than run: these tests are about which path a click takes
function track(mg) {
    mg.calls = [];
    mg.complete = (success) => mg.calls.push({ success, byPlayer: mg.closedByPlayer === true });
    return mg;
}

const setVw = (w) => Object.defineProperty(document.documentElement, 'clientWidth', { value: w, configurable: true });
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top });

test('a plain scene given showCancel: true draws no Cancel, and no empty controls row', () => {
    const mg = track(new MinigameScene(fresh(), { title: 'Box', showCancel: true, cancelText: 'Close' }));
    mg.init();
    assert.ok(document.getElementById('minigame-cancel') === null, 'no Cancel beside the X');
    assert.equal(document.querySelectorAll('.minigame-controls').length, 0, 'no empty controls row');
    // A footer button gets the row on first use, under the message line, made once
    const controls = mg.ensureControlsRow();
    assert.ok(controls?.classList.contains('minigame-controls'), 'the row is made for a footer button');
    assert.equal(mg.ensureControlsRow(), controls, 'and made once');
    assert.equal(controls.previousElementSibling, mg.messageContainer, 'under the message line');
    document.getElementById('minigame-close').click();
    assert.deepEqual(mg.calls, [{ success: false, byPlayer: true }], 'the X closes as the player');
});

test('a scene that keeps its button draws Cancel, and it closes as the player once', () => {
    class Keeps extends MinigameScene { static keepsCancelButton = true; }
    const mg = track(new Keeps(fresh(), { title: 'Sign in', cancelText: 'Continue' }));
    mg.init();
    const cancel = document.getElementById('minigame-cancel');
    assert.ok(cancel, 'Cancel is drawn');
    assert.equal(cancel.textContent, 'Continue');
    cancel.click();
    assert.deepEqual(mg.calls, [{ success: false, byPlayer: true }]);
});

test('a scene that keeps its button still draws none when the caller says showCancel: false or disableClose', () => {
    class Keeps extends MinigameScene { static keepsCancelButton = true; }
    let mg = new Keeps(fresh(), { showCancel: false });
    mg.init();
    assert.ok(document.getElementById('minigame-cancel') === null);
    mg = new Keeps(fresh(), { disableClose: true });
    mg.init();
    assert.ok(document.getElementById('minigame-cancel') === null);
    assert.equal(document.getElementById('minigame-close').style.display, 'none', 'the X is hidden too');
});

test('placeCloseButton puts the X 4px inside the frame border, measured from the container', () => {
    const mg = new MinigameScene(fresh(), { title: 'Box' });
    mg.init();
    setVw(800);
    mg.container.getBoundingClientRect = () => rect(0, 0, 800, 600);
    mg.gameContainer.getBoundingClientRect = () => rect(100, 50, 500, 400);
    mg.gameContainer.style.borderTopWidth = '2px';
    mg.gameContainer.style.borderRightWidth = '2px';
    mg.gameContainer.style.borderLeftWidth = '2px';
    mg.gameContainer.style.borderStyle = 'solid';
    mg.placeCloseButton();
    const x = document.getElementById('minigame-close');
    assert.equal(x.style.top, '56px', 'frame top 50 + border 2 + gap 4');
    assert.equal(x.style.right, '206px', 'container right 800 - frame right 600 + border 2 + gap 4');
    assert.ok(x.classList.contains('minigame-close-in-frame'));
});

test('placeCloseButton keeps the X on screen for a frame larger than the window, and clear of a scrollbar', () => {
    const mg = new MinigameScene(fresh(), { title: 'Box' });
    mg.init();
    setVw(800);
    mg.container.getBoundingClientRect = () => rect(0, 0, 800, 600);
    mg.gameContainer.getBoundingClientRect = () => rect(-20, -40, 900, 800);
    Object.defineProperty(mg.gameContainer, 'offsetWidth', { value: 900 });
    Object.defineProperty(mg.gameContainer, 'clientWidth', { value: 888 });
    mg.placeCloseButton();
    const x = document.getElementById('minigame-close');
    assert.equal(x.style.top, '4px', 'held at the window top');
    assert.equal(x.style.right, '16px', 'held at the window right, 12px scrollbar + 4px gap');
});

test('placeCloseButton leaves a hidden X and an unmeasured frame alone', () => {
    const mg = new MinigameScene(fresh(), { disableClose: true });
    mg.init();
    mg.gameContainer.getBoundingClientRect = () => rect(0, 0, 100, 100);
    mg.placeCloseButton();
    assert.equal(document.getElementById('minigame-close').style.top, '');
    const mg2 = new MinigameScene(fresh(), {});
    mg2.init();
    mg2.gameContainer.getBoundingClientRect = () => rect(0, 0, 0, 0);
    mg2.placeCloseButton();
    assert.equal(document.getElementById('minigame-close').style.top, '');
});

test('a closeInsideFrame scene watches its frame on start, and cleanup disconnects the watcher', () => {
    const observed = [];
    let disconnected = 0;
    window.ResizeObserver = class {
        constructor(cb) { this.cb = cb; }
        observe(el) { observed.push(el); }
        disconnect() { disconnected++; }
    };
    window.requestAnimationFrame = (f) => f();
    class Framed extends MinigameScene { static closeInsideFrame = true; }
    const mg = new Framed(fresh(), {});
    mg.init();
    let placed = 0;
    mg.placeCloseButton = () => { placed++; };
    mg.start();
    assert.ok(observed.includes(mg.gameContainer), 'the frame (closeAnchor) is observed');
    assert.ok(observed.includes(mg.container), 'and the shell, for its scrollbar width');
    assert.ok(placed >= 1, 'the X is placed on start');
    window.dispatchEvent(new window.Event('resize'));
    const afterResize = placed;
    assert.ok(afterResize >= 2, 'and again on a window resize');
    mg.cleanup();
    assert.equal(disconnected, 2, 'cleanup disconnects both observers');
    assert.equal(mg._closeObserver, null);
    window.dispatchEvent(new window.Event('resize'));
    assert.equal(placed, afterResize, 'the resize listener is gone too');
    delete window.ResizeObserver;
});

test('a scene without closeInsideFrame does not watch or move the X', () => {
    let made = 0;
    window.ResizeObserver = class { constructor() { made++; } observe() {} disconnect() {} };
    const mg = new MinigameScene(fresh(), {});
    mg.init();
    mg.start();
    assert.equal(made, 1, 'only the shell scrollbar watcher, no frame observer');
    assert.equal(document.getElementById('minigame-close').style.top, '');
    mg.cleanup();
    delete window.ResizeObserver;
});

test('the pump zooms its pixel canvas by the largest whole number that fits, never below 1', () => {
    const z = (w, h) => InfusionPumpMinigame.wholeZoom(w, h, 784, 510);
    assert.equal(z(1400, 960), 1, '1.78 rounds down to 1');
    assert.equal(z(1700, 1100), 2);
    assert.equal(z(2400, 1600), 3);
    assert.equal(z(800, 560), 1);
    assert.equal(z(915, 372), 1, 'too small for 1: stays 1 and scrolls');
    assert.equal(z(0, 0), 1);
    assert.equal(z(NaN, 500), 1);
});

// Critique B IP1: on a window narrower than the side-by-side canvas the MAR record stacks above
// the pump in a column that fits a 390px phone with a scrollbar beside it
test('the pump stacks the MAR record above the keypad when its box is narrower than 784px', () => {
    assert.equal(InfusionPumpMinigame.isStacked(1400), false);
    assert.equal(InfusionPumpMinigame.isStacked(800), false, '800x600 keeps the side-by-side pump');
    assert.equal(InfusionPumpMinigame.isStacked(901), false, '915x412 keeps the side-by-side pump');
    assert.equal(InfusionPumpMinigame.isStacked(783), true);
    assert.equal(InfusionPumpMinigame.isStacked(390), true);
    assert.equal(InfusionPumpMinigame.isStacked(0), false, 'no width yet: side by side');
    assert.ok(STACK_W <= 390 - 15, 'the stacked column fits a phone beside a 15px scrollbar');
    const side = InfusionPumpMinigame.layoutFor(false);
    assert.deepEqual([side.w, side.h, side.rx.x, side.rx.w, side.pmp.x, side.pmp.w], [784, 510, 8, 290, 302, 474]);
    const stack = InfusionPumpMinigame.layoutFor(true);
    assert.equal(stack.w, STACK_W);
    assert.equal(stack.rx.w, STACK_W - 16);
    assert.equal(stack.pmp.w, STACK_W - 16);
    assert.notEqual(InfusionPumpMinigame.layoutFor(true).rx, stack.rx, 'each call gets its own rectangles to fill in');
});

test('the pump keypad and Confirm keep their side-by-side places, and fit the stacked column', () => {
    const side = InfusionPumpMinigame.pumpGeometry(InfusionPumpMinigame.layoutFor(false).pmp);
    assert.deepEqual([side.ix, side.iw, side.scr.y, side.scr.h, side.kpY0, side.btnW, side.confY], [314, 450, 20, 155, 183, 146, 406]);
    const pmp = { ...InfusionPumpMinigame.layoutFor(true).pmp, y: 400 };
    const g = InfusionPumpMinigame.pumpGeometry(pmp, 180);
    assert.equal(g.ix + 3 * g.btnW + 2 * 5 <= pmp.x + pmp.w - 12, true, 'three keys fit inside the bezel');
    assert.equal(g.kpY0, 400 + 12 + 180 + 8);
});

// sis01 finger play, 24 Dec: at 844x390 the typed rate and Confirm were never in view together
test('a short window puts the keypad beside the pump screen, with Confirm under the typed rate', () => {
    const P = InfusionPumpMinigame;
    assert.equal(P.shortWidth(844, 350), 784, 'phone held sideways');
    assert.equal(P.shortWidth(740, 320), 640, 'narrower phone held sideways');
    assert.equal(P.shortWidth(390, 804), 0, 'upright phone: stacked as before');
    assert.equal(P.shortWidth(1366, 728), 0, 'laptop: side by side as before');
    assert.equal(P.shortWidth(800, 510), 0, 'the side-by-side pump fits exactly');
    assert.equal(P.shortWidth(568, 280), 0, 'too narrow for two panels');
    assert.equal(P.shortWidth(844, 0), 0, 'no height yet');
    for (const w of [784, 640]) {
        const L = P.layoutFor(false, w);
        assert.equal(L.pmp.x + L.pmp.w, w - 8);
        const g = P.pumpGeometry(L.pmp, 190, true);
        const right = g.ix + g.iw;
        assert.ok(g.ix + 3 * g.btnW + 2 * 5 < g.scr.x, 'keys end before the screen');
        assert.equal(g.scr.x + g.scr.w, right);
        assert.ok(g.btnW >= 44 && g.btnH >= 50, 'keys are big enough for a finger');
        assert.ok(g.scr.w >= 184, 'LIBRARY RANGE fits on one line');
        assert.equal(g.confY, g.scr.y + g.scr.h + 8, 'Confirm sits straight under the screen');
        assert.equal(g.confX, g.scr.x);
        assert.ok(g.confY + 54 <= 300, 'the whole pump shows above the More below strip at 390px');
        const keysEnd = g.kpY0 + 4 * g.btnH + 3 * 5;
        assert.ok(keysEnd <= g.confY + 54 && keysEnd > g.confY + 50, 'the keypad ends level with Confirm');
    }
});

// The More below strip shrinks the box; the layout follows the frame, so it cannot flip back and forth
test('the pump changes layout with the window, once, and not with the More below strip', () => {
    const { mg } = pumpWithBox();
    const root = mg.gameContainer;
    const frame = root.querySelector('.ip-scroll-frame');
    const box = root.querySelector('#ip-phaser-container');
    let size = { width: 844, height: 804 };
    let strip = 0;
    frame.getBoundingClientRect = () => ({ ...size });
    box.getBoundingClientRect = () => ({ width: size.width, height: size.height - strip });
    const calls = [];
    mg._relayout = (stacked, shortW) => { calls.push([stacked, shortW]); mg._L = InfusionPumpMinigame.layoutFor(stacked, shortW); };
    mg.phaserGame = { scale: { zoom: 1, setZoom() {} } };
    mg.placeCloseButton = () => {};
    mg._L = InfusionPumpMinigame.layoutFor(false);
    mg._fitZoom();
    assert.deepEqual(calls, []);
    size = { width: 844, height: 350 };
    mg._fitZoom();
    strip = 44;
    mg._fitZoom();
    assert.deepEqual(calls, [[false, 784]]);
    size = { width: 390, height: 804 };
    mg._fitZoom();
    size = { width: 844, height: 530 };
    mg._fitZoom();
    mg._fitZoom();
    assert.deepEqual(calls, [[false, 784], [true, 0], [false, 0]], '530px frame with the strip out stays side by side');
});

test('pump pop-ups centre on the part of the canvas the box shows', () => {
    const y = InfusionPumpMinigame.modalCentreY;
    assert.equal(y(0, 960, 1, 510, 320), 255, 'whole canvas shown: canvas centre');
    assert.equal(y(0, 336, 1, 510, 320), 168, '915x412, not scrolled: centre of the top 336px');
    assert.equal(y(174, 336, 1, 510, 320), 342, 'scrolled to the end');
    assert.equal(y(0, 768, 1, 888, 320), 384);
    assert.equal(y(0, 100, 1, 888, 320), 164, 'never above the canvas top');
    assert.equal(y(800, 768, 1, 888, 320), 724, 'never below the canvas bottom');
    assert.equal(y(0, 100, 1, 200, 320), 100, 'pop-up taller than the canvas: canvas centre');
});

// Slice 7 R3 M1: the pump's box scrolls on a swipe, so its buttons act on a tap only
function pumpWithBox(scrollTop = 0) {
    const root = fresh();
    root.innerHTML = '<div class="ip-scroll-frame"><div id="ip-phaser-container"><canvas></canvas></div>'
        + '<button id="ip-more-below" hidden>MORE BELOW</button></div>';
    const mg = Object.create(InfusionPumpMinigame.prototype);
    mg.gameContainer = root;
    const box = root.querySelector('#ip-phaser-container');
    let st = scrollTop;
    Object.defineProperty(box, 'scrollTop', { get: () => st, set: (v) => { st = v; }, configurable: true });
    return { mg, box, root };
}

function fakeButton() {
    const handlers = {};
    return {
        on(type, fn) { (handlers[type] ||= []).push(fn); return this; },
        emit(type, ...args) { for (const fn of handlers[type] || []) fn(...args); return true; }
    };
}

const pointer = (distance) => ({ getDistance: () => distance });

test('the pump shows More below until the box is scrolled to its end', () => {
    const box = (sh, ch, st) => ({ scrollHeight: sh, clientHeight: ch, scrollTop: st });
    assert.equal(InfusionPumpMinigame.hasMoreBelow(box(510, 372, 0)), true);
    assert.equal(InfusionPumpMinigame.hasMoreBelow(box(510, 372, 100)), true);
    assert.equal(InfusionPumpMinigame.hasMoreBelow(box(510, 372, 138)), false, 'at the end');
    assert.equal(InfusionPumpMinigame.hasMoreBelow(box(510, 372, 137)), false, 'within 2px of the end');
    assert.equal(InfusionPumpMinigame.hasMoreBelow(box(510, 600, 0)), false, 'nothing to scroll');
    assert.equal(InfusionPumpMinigame.hasMoreBelow(null), false);
});

test('a pump button acts on a tap, not on a swipe or a press that scrolled the box', () => {
    const { mg, box } = pumpWithBox(0);
    const btn = fakeButton();
    let taps = 0;
    mg._onTap(btn, () => { taps += 1; });

    btn.emit('pointerdown'); btn.emit('pointerup', pointer(3));
    assert.equal(taps, 1, 'a still press and release is a tap');

    btn.emit('pointerdown'); btn.emit('pointerup', pointer(40));
    assert.equal(taps, 1, 'a drag is not a tap');

    btn.emit('pointerdown'); box.scrollTop = 120; btn.emit('pointerup', pointer(0));
    assert.equal(taps, 1, 'the box scrolled between press and release');

    btn.emit('pointerdown'); btn.emit('pointerout'); btn.emit('pointerup', pointer(0));
    assert.equal(taps, 1, 'released after leaving the button');

    btn.emit('pointerup', pointer(0));
    assert.equal(taps, 1, 'a release with no press on this button');

    btn.emit('pointerdown'); btn.emit('pointerup', pointer(0));
    assert.equal(taps, 2);
});

test('the pump keeps presses on More below to itself and scrolls to the end on a click', () => {
    const { mg, box, root } = pumpWithBox(0);
    Object.defineProperty(box, 'scrollHeight', { value: 510, configurable: true });
    Object.defineProperty(box, 'clientHeight', { value: 372, configurable: true });
    box.scrollTo = ({ top }) => { box.scrollTop = Math.min(top, 138); };
    mg._fitZoom = () => mg._updateMoreBelow();
    const seen = [];
    for (const type of ['mousedown', 'touchstart', 'pointerdown']) window.addEventListener(type, () => seen.push(type));
    mg._watchZoom();
    const cue = root.querySelector('#ip-more-below');
    assert.equal(cue.hidden, false, 'More below shows at the top');
    for (const type of ['mousedown', 'touchstart', 'pointerdown']) cue.dispatchEvent(new window.Event(type, { bubbles: true }));
    assert.deepEqual(seen, [], 'no press on the cue reaches the window, where Phaser listens');
    cue.click();
    assert.equal(box.scrollTop, 138);
    box.dispatchEvent(new window.Event('scroll'));
    assert.equal(cue.hidden, true, 'hidden at the end');
    // Slice 7 R4 n1: a release on the cue goes on to the window, so Phaser ends the press
    const ups = [];
    for (const type of ['mouseup', 'touchend', 'pointerup']) window.addEventListener(type, () => ups.push(type));
    for (const type of ['mouseup', 'touchend', 'pointerup']) cue.dispatchEvent(new window.Event(type, { bubbles: true }));
    assert.deepEqual(ups, ['mouseup', 'touchend', 'pointerup'], 'releases on the cue reach the window');
    mg._unwatchZoom();
});

// Slice 7 R4 B1: cancelling the canvas touchend left every Phaser game's touch pointer held
// down, so the world ignored touch after the pump closed. Touch events now pass untouched;
// the browser's compatibility mouse events after a touch are stopped on the box instead.
test('the pump never cancels a canvas touch, and stops mouse events only within 800ms of a touch', () => {
    const { mg, root } = pumpWithBox(0);
    mg._fitZoom = () => {};
    const canvas = root.querySelector('canvas');
    const seen = [];
    for (const type of ['mousedown', 'mouseup', 'mousemove']) canvas.addEventListener(type, () => seen.push(type));
    const realNow = performance.now;
    let now = 10000;
    performance.now = () => now;
    try {
        mg._watchZoom();
        for (const type of ['touchstart', 'touchend']) {
            const ev = new window.Event(type, { bubbles: true, cancelable: true });
            canvas.dispatchEvent(ev);
            assert.equal(ev.defaultPrevented, false, `${type} on the canvas is not cancelled`);
        }
        now += 50;
        for (const type of ['mousedown', 'mouseup', 'mousemove']) canvas.dispatchEvent(new window.MouseEvent(type, { bubbles: true }));
        assert.deepEqual(seen, [], 'the compatibility mouse events after a tap never reach the canvas');

        now += 800;
        canvas.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
        assert.deepEqual(seen, ['mousedown'], 'a mouse press 800ms after the last touch gets through');

        mg._unwatchZoom();
        canvas.dispatchEvent(new window.Event('touchend', { bubbles: true }));
        now += 10;
        canvas.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
        assert.deepEqual(seen, ['mousedown', 'mousedown'], 'the listeners go with the pump');
        assert.equal(mg._compatMouse, null);
    } finally {
        performance.now = realNow;
    }
    assert.equal(InfusionPumpMinigame.isCompatMouse(100, 100), true);
    assert.equal(InfusionPumpMinigame.isCompatMouse(899, 100), true);
    assert.equal(InfusionPumpMinigame.isCompatMouse(900, 100), false);
    assert.equal(InfusionPumpMinigame.isCompatMouse(100, -Infinity), false, 'no touch yet');
});

test('closing any minigame releases main-game touch pointers still held down', async () => {
    const { MinigameFramework } = await imp('minigames/framework/minigame-manager.js');
    const mouse = { isDown: true, active: true };
    const held = () => ({ isDown: true, active: true, buttons: 1, identifier: 7, pointerId: 7 });
    const pointers = [mouse, held(), held(), { isDown: false, active: false, identifier: -1 }];
    const mainScene = {
        input: {
            mouse: { enabled: false },
            keyboard: { enabled: false },
            manager: { pointers, mousePointer: mouse }
        }
    };
    const fw = Object.create(MinigameFramework);
    fw.mainGameScene = mainScene;
    fw.gameInputDisabled = true;
    fw.registeredScenes = {};
    fw._updateBarkLayer = () => {};
    window.resumeKeyboardInput = () => {};
    fw.currentMinigame = { cleanup() {}, params: {}, container: null };
    fw.endMinigame(false, null);
    const stillHeld = pointers.slice(1).filter((p) => p.isDown || p.active);
    assert.deepEqual(stillHeld, [], 'no touch pointer is left held after close');
    assert.equal(pointers[1].identifier, -1);
    assert.equal(mouse.isDown, true, 'the mouse pointer is left alone');
    assert.equal(fw.releaseHeldTouchPointers(), 0, 'nothing left to release');
    fw.mainGameScene = null;
    const savedGame = window.game;
    window.game = undefined;
    try {
        assert.equal(fw.releaseHeldTouchPointers(), 0, 'no main scene: no error');
    } finally {
        window.game = savedGame;
    }
});

// Slice 7 R5 m2: nothing called MinigameFramework.init before person-chat from an NPC, so
// mainGameScene was null and the release did nothing
test('with no main scene set, closing a minigame releases the held pointers of window.game', async () => {
    const { MinigameFramework } = await imp('minigames/framework/minigame-manager.js');
    const mouse = { isDown: false, active: false };
    const held = () => ({ isDown: true, active: true, buttons: 1, identifier: 3, pointerId: 3 });
    const savedGame = window.game;
    try {
        for (const shape of ['scene', 'phaser-game']) {
            const pointers = [mouse, held(), held()];
            const manager = { pointers, mousePointer: mouse };
            // window.game is the main scene once create() ran, the Phaser.Game before then
            window.game = shape === 'scene' ? { input: { manager } } : { input: manager };
            const fw = Object.create(MinigameFramework);
            fw.mainGameScene = null;
            fw.gameInputDisabled = false;
            fw.registeredScenes = {};
            fw._updateBarkLayer = () => {};
            window.resumeKeyboardInput = () => {};
            fw.currentMinigame = { cleanup() {}, params: {}, container: null };
            fw.endMinigame(false, null);
            assert.deepEqual(pointers.slice(1).filter((p) => p.isDown || p.active), [], `${shape}: both held pointers released`);
        }
    } finally {
        window.game = savedGame;
    }
});

// Slice 7 R5 m1: a real mouse click right after a tap is no longer dropped
test('the pump stops only compatibility mouse events: sourceCapabilities first, then time and nearness', () => {
    const near = { x: 100, y: 100 };
    const ev = (extra) => ({ clientX: 100, clientY: 100, ...extra });
    assert.equal(InfusionPumpMinigame.isCompatMouse(200, 100, ev({ sourceCapabilities: { firesTouchEvents: false } }), near), false,
        'a real mouse click 100ms after a touch gets through');
    assert.equal(InfusionPumpMinigame.isCompatMouse(200, 100, ev({ sourceCapabilities: { firesTouchEvents: true } }), near), true,
        "the browser's echo of the touch is stopped");
    assert.equal(InfusionPumpMinigame.isCompatMouse(5000, 100, ev({ sourceCapabilities: { firesTouchEvents: true } }), near), true,
        'an echo is stopped whatever the time');
    assert.equal(InfusionPumpMinigame.isCompatMouse(200, 100, ev({ clientX: 140 }), near), false,
        'no sourceCapabilities: a click 40px from the touch gets through');
    assert.equal(InfusionPumpMinigame.isCompatMouse(200, 100, ev({ clientX: 110 }), near), true,
        'no sourceCapabilities: a mouse event 10px from the touch within 800ms is its echo');
    assert.equal(InfusionPumpMinigame.isCompatMouse(1000, 100, ev({ clientX: 100 }), near), false,
        'no sourceCapabilities: after 800ms it is a real click');
});

test('short pump: a message over two lines drops to 16px and typing restores 32px; other layouts never change size', () => {
    const run = (short, text) => {
        const t = { size: '32px', text: '', setColor() { return t; }, setText(s) { t.text = s; return t; },
            setFontSize(s) { t.size = s; return t; },
            get height() { return Math.ceil(t.text.length / 17) * 32; } };
        const pump = Object.create(InfusionPumpMinigame.prototype);
        Object.assign(pump, { _L: { short }, _displayText: t, _messageRoom: 64, _messageShrunk: false, currentInput: '' });
        pump._showMessage(text, '#00ff88');
        const shown = t.size;
        pump.currentInput = '5';
        pump._updateDisplay();
        return [shown, t.size];
    };
    const long = 'A message that needs three lines of the short screen';
    assert.deepEqual(run(true, long), ['16px', '32px']);
    assert.deepEqual(run(true, 'RATE SET'), ['32px', '32px']);
    assert.deepEqual(run(false, long), ['32px', '32px'], 'desktop and upright phone as before');
});

test('short pump: both answers of a warning show at once; other layouts keep their stacked answers', () => {
    const P = InfusionPumpMinigame;
    for (const kind of ['conflict', 'verify']) {
        for (const w of [640, 784]) {
            const m = P.modalLayout(kind, w, true);
            assert.ok(m.mh <= 260, `${kind}: fits the 276px a 740x360 phone shows`);
            assert.equal(m.yes.y, m.no.y, 'side by side');
            assert.ok(m.no.x - m.yes.x >= m.btnW + 8, 'with a gap between them');
            assert.ok(m.no.x + m.btnW / 2 <= m.mw / 2 - 8 && m.yes.y + m.btnH / 2 <= m.mh / 2 - 8, 'inside the window');
            assert.ok(m.btnH >= 44, 'big enough for a finger');
            assert.ok(m.prompt + 18 <= m.yes.y - m.btnH / 2, 'clear of a two-line question');
        }
    }
    assert.deepEqual(P.modalLayout('conflict', 784), { mw: 420, mh: 320, title: 18, drug: -80, lib: -46, entry: -10,
        mar: 18, prompt: 40, btnW: 380, btnH: 38, wrap: 0, yes: { x: 0, y: 88 }, no: { x: 0, y: 138 } });
    assert.deepEqual(P.modalLayout('verify', 784), { mw: 380, mh: 300, title: 20, drug: -60, dose: -18,
        prompt: 40, btnW: 340, btnH: 38, wrap: 0, yes: { x: 0, y: 82 }, no: { x: 0, y: 130 } });
});
