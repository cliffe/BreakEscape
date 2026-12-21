// Lockpick fixes: (a) the green shear-line highlight is visible (the yellow binding highlight
// steps aside while a pin is in the band, and comes back when it leaves unset); (b) pin lift is
// time-based, so 60, 120 and 144 Hz agree and a long frame is clamped; (c) the feedback line's
// class tells progress, failure and info apart.
// Run with: node test/js/lockpick-shear-green-and-rate.test.mjs
// LOCKPICK_DIR overrides the folder the modules load from (used to prove the test fails on main).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const dir = process.env.LOCKPICK_DIR || join(here, '../../public/break_escape/js/minigames/lockpicking');
const mjs = (f) => import(pathToFileURL(join(dir, f)).href);
const { PinManagement } = await mjs('pin-management.js');
const { PinVisuals } = await mjs('pin-visuals.js');
const { KeyInsertion } = await mjs('key-insertion.js');

const gfx = () => ({ visible: true, setVisible(v) { this.visible = v; return this; }, clear() {}, fillStyle() {}, fillRect() {} });
function fakeContainer() {
    const list = [];
    return {
        list,
        add: (c) => { list.push(c); },
        addAt: (c, i) => { list.splice(i, 0, c); },
        getIndex: (c) => list.indexOf(c),
        moveAbove: (c, ref) => { list.splice(list.indexOf(c), 1); list.splice(list.indexOf(ref) + 1, 0, c); },
        on() {}
    };
}
function fakeFeedback() {
    const cls = new Set(['lockpick-feedback']);
    return { textContent: '', classList: { add: (...c) => c.forEach((x) => cls.add(x)), remove: (...c) => c.forEach((x) => cls.delete(x)), contains: (x) => cls.has(x) } };
}

// One pin (binding order 0). driverPinLength 30: boundary is at the shear line at height 25.
function lock() {
    const pin = {
        index: 0, binding: 0, driverPinLength: 30, keyPinLength: 30, currentHeight: 0, keyPinHeight: 0, driverPinHeight: 0,
        isSet: false, isOverpicked: false, container: fakeContainer(), keyPin: gfx(), driverPin: gfx(), spring: gfx()
    };
    const parent = {
        pins: [pin], pinCount: 2, liftSpeed: 1, thresholdSensitivity: 5, highlightPinAlignment: true, highlightBindingOrder: true,
        sounds: {}, feedback: fakeFeedback(),
        lockState: { tensionApplied: true, currentPin: pin, pinsSet: 0 }, gameState: { mouseDown: true },
        scene: { add: { graphics: gfx } },
        gameUtil: { shouldPinBind: (p) => p.binding === 0 },
        hookMech: { updateHookPosition() {} },
        toolMgr: {}, keyAnim: { lockPickingSuccess() {} }
    };
    parent.keyInsertion = new KeyInsertion(parent);
    parent.pinMgmt = new PinManagement(parent);
    parent.pinVisuals = new PinVisuals(parent);
    return { parent, pin, pm: parent.pinMgmt };
}
// Frames of a held pin: beginFrame then liftPin, as lockpicking-game-phaser update() does
function hold(pm, pin, ms, hz, each) {
    const dt = 1000 / hz;
    pm.beginFrame?.(0);
    for (let t = dt; t <= ms + 1e-6; t += dt) {
        pm.beginFrame?.(t);
        pm.liftPin();
        each?.(dt);
    }
}

test('a: green shows over the yellow binding highlight while the pin is in the band', () => {
    const { pin, pm } = lock();
    pm.updateBindingPins();
    assert.equal(pin.bindingHighlight.visible, true, 'yellow shows with tension');
    let seenBand = false;
    hold(pm, pin, 400, 60, () => {
        if (pin.shearHighlight?.visible && !seenBand) {
            seenBand = true;
            assert.equal(pin.bindingHighlight.visible, false, 'yellow hidden while green shows');
            assert.ok(pin.container.getIndex(pin.shearHighlight) > pin.container.getIndex(pin.bindingHighlight), 'green sits above yellow');
        }
    });
    assert.ok(seenBand, 'the pin reached the band');
});

test('a: the yellow returns when the pin leaves the band unset, or is released unset', () => {
    const { pin, pm, parent } = lock();
    pm.updateBindingPins();
    // lift past the band (height 29+) but short of overpicking (35)
    hold(pm, pin, 520, 60);
    assert.ok(pin.currentHeight > 29 && pin.currentHeight < 35, `height ${pin.currentHeight}`);
    assert.equal(pin.shearHighlight.visible, false, 'green gone');
    assert.equal(pin.bindingHighlight.visible, true, 'yellow back while the pin is unset');
    // released unset: it drops, the yellow stays
    parent.pinVisuals.checkPinSet(pin);
    assert.equal(pin.isSet, false);
    assert.equal(pin.bindingHighlight.visible, true);
});

test('a: updateBindingPins does not bring the yellow back over a visible green', () => {
    const { pin, pm } = lock();
    pm.updateBindingPins();
    pin.shearHighlight = gfx();
    pin.container.addAt(pin.shearHighlight, 0);
    pm.updateBindingPins();
    assert.equal(pin.bindingHighlight.visible, false);
});

test('b: pin height and in-band time agree at 60, 120 and 144 Hz', () => {
    const results = {};
    for (const hz of [60, 120, 144]) {
        const { pin, pm } = lock();
        let band = 0;
        hold(pm, pin, 1000, hz, (dt) => { if (pin.shearHighlight?.visible) band += dt; });
        results[hz] = { h: pin.currentHeight, band };
    }
    console.error('in-band ms:', JSON.stringify(results));
    for (const hz of [120, 144]) {
        assert.ok(Math.abs(results[hz].h - results[60].h) <= 1, `height at ${hz} Hz: ${results[hz].h} vs ${results[60].h}`);
        assert.ok(Math.abs(results[hz].band - results[60].band) <= 1000 / 40, `band at ${hz} Hz: ${results[hz].band} vs ${results[60].band}`);
    }
});

test('b: a long frame is clamped to 50 ms and the first frame counts as one 60 Hz step', () => {
    const { pm } = lock();
    pm.beginFrame(0);
    assert.ok(Math.abs(pm.frameScale - 1) < 1e-9, 'first frame');
    pm.beginFrame(500);
    assert.ok(Math.abs(pm.frameScale - 50 / (1000 / 60)) < 1e-9, `scale ${pm.frameScale}`);
    pm.beginFrame(500 + 1000 / 120);
    assert.ok(Math.abs(pm.frameScale - 0.5) < 1e-9);
});

test('b: pin fall on release is time-based too', () => {
    const { pin, pm, parent } = lock();
    parent.lockState.tensionApplied = false;
    pin.currentHeight = 40;
    pm.beginFrame(0);
    pm.beginFrame(1000 / 120);
    pm.applyGravity();
    assert.ok(Math.abs(pin.currentHeight - (40 - 2.25 / 2)) < 1e-9, `${pin.currentHeight}`);
});

test('c: feedback kinds set a class that changes with the next message', () => {
    const { pin, pm, parent } = lock();
    const fb = parent.feedback;
    const kind = () => ['progress', 'fail', 'info'].find((k) => fb.classList.contains(`lockpick-feedback--${k}`));
    parent.keyInsertion.updateFeedback('Plain message');
    assert.equal(kind(), 'info', 'info is the default');

    pin.isOverpicked = true;
    parent.pinVisuals.checkPinSet(pin);
    assert.match(fb.textContent, /overpicked/);
    assert.equal(kind(), 'fail');
    assert.equal(fb.classList.contains('lockpick-feedback--info'), false, 'only one kind class at a time');

    // a new lift while a pin is still overpicked: the overpick line is still true and stays
    pm.noteLiftStart(pin);
    assert.match(fb.textContent, /overpicked/);
    assert.equal(kind(), 'fail');

    // a stale fail with nothing overpicked (tension on) goes when a pin starts lifting
    pin.isOverpicked = false;
    parent.keyInsertion.updateFeedback('Something failed', 'fail');
    pm.noteLiftStart(pin);
    assert.match(fb.textContent, /^Lifting pin 1/);
    assert.equal(kind(), 'info');

    pin.isOverpicked = false;
    pin.currentHeight = 25;
    parent.pinVisuals.checkPinSet(pin);
    assert.match(fb.textContent, /^Pin 1 set/);
    assert.equal(kind(), 'progress');

    parent.keyInsertion.updateFeedback('Tension applied. Only the binding pin can be set - others will fall back down.', 'info');
    assert.equal(kind(), 'info');
});

// Owner (21 Dec): fix the refresh rate, keep the tuning. Each tier's green window at any refresh
// rate matches what main gives at 60 Hz (frame-bound: 7 frames, about 117 ms, for liftSpeed 1 and 1.2).
test('b: each tier keeps main\'s 60 Hz green window, and 120/144 Hz match it', () => {
    const MAIN_60HZ_MS = 7 * (1000 / 60);
    for (const [tier, liftSpeed] of [['easy/medium', 1], ['hard', 1.2]]) {
        for (const hz of [60, 120, 144]) {
            const { pin, pm, parent } = lock();
            parent.liftSpeed = liftSpeed;
            let band = 0;
            hold(pm, pin, 1500, hz, (dt) => { if (pin.shearHighlight?.visible) band += dt; });
            const tol = hz === 60 ? 1e-6 : 1000 / 60;
            assert.ok(Math.abs(band - MAIN_60HZ_MS) <= tol, `${tier} at ${hz} Hz: ${band} ms vs main 60 Hz ${MAIN_60HZ_MS} ms`);
        }
    }
});

test('c: a really overpicked pin plays the sound and shows the message once', () => {
    const { parent, pin, pm } = lock();
    let plays = 0;
    parent.sounds = { overtension: { play: () => { plays++; } } };
    const other = { ...pin, index: 1, binding: 1, container: fakeContainer(), keyPin: gfx(), driverPin: gfx(), spring: gfx() };
    parent.pins = [pin, other];
    const writes = [];
    const orig = parent.keyInsertion.updateFeedback.bind(parent.keyInsertion);
    parent.keyInsertion.updateFeedback = (m, k) => { writes.push(m); orig(m, k); };
    hold(pm, pin, 1500, 60);
    assert.equal(pin.isOverpicked, true);
    assert.equal(plays, 1, 'sound once');
    assert.equal(writes.filter((m) => /overpicked/.test(m)).length, 1, 'message once');
    // holding it more, or starting the lift again, keeps the overpick text
    pm.noteLiftStart(pin);
    assert.match(parent.feedback.textContent, /overpicked/);
});

test('c: a held set pin lifts its key pin to driverPinLength - 5 in about (len-5)/30 s', () => {
    const { parent, pin, pm } = lock();
    pin.isSet = true;
    pin.keyPinHeight = 0;
    let t = 0;
    pm.beginFrame(0);
    let frames = 0;
    while (pin.keyPinHeight < pin.driverPinLength - 5 - 1e-9 && frames < 600) {
        t += 1000 / 60;
        pm.beginFrame(t);
        pm.liftPin();
        frames++;
    }
    assert.ok(Math.abs(pin.keyPinHeight - (pin.driverPinLength - 5)) < 1e-9, `${pin.keyPinHeight}`);
    const expectedMs = ((pin.driverPinLength - 5) / 30) * 1000;
    assert.ok(Math.abs(t - expectedMs) <= 2 * 1000 / 60, `took ${t} ms, expected about ${expectedMs}`);
});
