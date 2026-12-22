// The play companion's hold on synthetic input: the guard and release rules in
// test-bridge/input.js, and window.__test.companion in test-bridge/index.js.
// The real input.js and index.js run; everything they import besides is stubbed.
// Run with: node test/js/test-bridge-hold.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const bridgeSrc = join(here, '../../public/break_escape/js/systems/test-bridge');
const dir = mkdtempSync(join(tmpdir(), 'bridge-hold-'));
const sys = join(dir, 'systems/test-bridge');
mkdirSync(sys, { recursive: true });
mkdirSync(join(dir, 'utils'), { recursive: true });
mkdirSync(join(dir, 'core'), { recursive: true });
const put = (path, text) => writeFileSync(join(dir, path), text);
const stubs = (names, body = '() => null') => names.map(n => `export const ${n} = ${body};`).join('\n') + '\n';

put('package.json', '{"type":"module"}\n');
for (const f of ['input.js', 'index.js', 'door-reason.js', 'pick-lock.js']) {
    put(`systems/test-bridge/${f}`, readFileSync(join(bridgeSrc, f), 'utf8'));
}
put('systems/test-bridge/state.js', stubs(['getState', 'scanNearby', 'activeMinigameSummary', 'detectBlockingUi',
    'sessionOverlayShowing', 'sessionOverlayButtons', 'interactionMenuState', 'solveStandingPoint',
    'engineInteractDistance', 'plainNearestEntity', 'roomContents', 'doorways']));
put('systems/test-bridge/wait.js',
    'export const waitForMovementEnd = async () => { globalThis.__duringMove?.(); return { ok: true, elapsedMs: 1 }; };\n' +
    stubs(['waitUntil', 'waitForGlobal', 'waitForEvent', 'waitFrames', 'waitForMinigame', 'waitForMinigameClosed']));
put('systems/test-bridge/log.js', 'export const installEventCapture = () => true;\n' +
    stubs(['logAction', 'logNote', 'drain', 'peek', 'clear', 'currentSeq']) + 'export const eventsSince = () => [];\n');
for (const [file, name] of [['minigames', 'minigameBridge'], ['access', 'accessBridge'], ['network', 'networkBridge'],
    ['wifi-panel', 'wifiPanelBridge'], ['combat', 'combatBridge'], ['lock-step', 'lockStepBridge']]) {
    put(`systems/test-bridge/${file}.js`, `export const ${name} = {};\n`);
}
put('systems/test-bridge/throttle.js', stubs(['throttleFps', 'unthrottleFps']));
put('systems/test-bridge/aim.js', 'export const chooseAimPoint = () => null;\nexport const rivalsAt = () => [];\n');
put('systems/tap-pick.js', 'export const opaqueAt = () => true;\n');
put('utils/constants.js', 'export const INTERACTION_RANGE = 32;\nexport const DOOR_INTERACTION_RANGE = 64;\n');
put('utils/overlay-open.js', 'export const workstationPopupOpen = () => false;\n');
put('systems/interaction-reach.js', 'export const reachX = (s) => s.x;\nexport const reachY = (s) => s.y;\n');
put('systems/interaction-walls.js', stubs(['wallClearFrom', 'sameRoomFrom'], '() => true'));
put('core/player.js',
    'export const movePlayerToPoint = (x, y) => { globalThis.__moves.push([x, y]); };\n' +
    'export const stopClickToMove = () => { globalThis.__order.push("stopClickToMove"); };\n' +
    'export const getPlayerPathRequestId = () => 7;\n');

// ── A DOM that only records what is dispatched at it ────────────────────────
let sent = [];
let onSend = null;
const target = (name) => ({ dispatchEvent: (e) => { sent.push(`${name}:${e.type}${e.key ? ':' + e.key : ''}`); onSend?.(e); return true; } });
class FakeEvent { constructor(type, init = {}) { Object.assign(this, init); this.type = type; } }
globalThis.Event = globalThis.KeyboardEvent = globalThis.MouseEvent = globalThis.PointerEvent = FakeEvent;
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
const canvas = { ...target('canvas'), getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 480 }) };
globalThis.document = { ...target('document'), querySelector: () => canvas, elementsFromPoint: () => [], body: {} };
globalThis.window = globalThis;

const input = await import(pathToFileURL(join(sys, 'input.js')));
const bridge = (await import(pathToFileURL(join(sys, 'index.js')))).default;
const { companion } = bridge;

const element = () => ({ ...target('el'), value: '', focus() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 10, height: 10 }) });

function reset() {
    input.releaseAll();
    input.setHeld(false);
    sent = [];
    onSend = null;
    Object.assign(globalThis, { __moves: [], __order: [], __duringMove: null, preventPlayerMovement: false, scrollX: 0, scrollY: 0 });
    window.game = { cameras: { main: { width: 640, height: 480, scrollX: 0, scrollY: 0, zoom: 1 } } };
    window.player = { x: 100, y: 100, body: { center: { x: 100, y: 130 }, halfHeight: 5 } };
    window.rooms = {};
    window.chairs = [];
    delete window.seating;
    delete window.phoneRinger;
    window.__clearPendingTapUse = () => __order.push('tapUse');
    window.__clearPendingGateWalk = () => __order.push('gateWalk');
    window.cancelClickToMove = () => __order.push('cancelClickToMove');
}

const takenBack = { name: 'TakenBack' };

// Must run first: before any hold has ever been set on this page.
test('with no hold ever set, a release with no press behind it still dispatches', async () => {
    reset();
    input.keyUp('e');
    assert.deepEqual(sent, ['document:keyup:e']);
    sent = [];
    const first = input.clickWorld(10, 10);
    const second = input.clickWorld(20, 20);
    await Promise.all([first, second]);
    assert.equal(sent.filter(s => s === 'canvas:mouseup').length, 2);
});

test('held: nothing is dispatched and every entry point throws TakenBack', async () => {
    reset();
    input.setHeld(true);
    const before = input.syntheticCount();
    assert.throws(() => input.keyDown('e'), takenBack);
    assert.throws(() => input.clickElement(element()), takenBack);
    assert.throws(() => input.assertLive(), takenBack);
    await assert.rejects(input.clickWorld(10, 10), takenBack);
    await assert.rejects(input.typeInto(element(), '12'), takenBack);
    await assert.rejects(input.pressKey('e'), takenBack);
    assert.deepEqual(sent, []);
    assert.equal(input.syntheticCount(), before);
    input.setHeld(false);
    assert.doesNotThrow(() => input.assertLive());
});

test('the counter includes pointer moves', async () => {
    reset();
    const before = input.syntheticCount();
    await input.clickWorld(10, 10);
    assert.equal(sent[1], 'canvas:mousemove');
    assert.equal(input.syntheticCount() - before, 6);
});

test('a hold set between the move and the press stops the click', async () => {
    reset();
    onSend = (e) => { if (e.type === 'mousemove') input.setHeld(true); };
    await assert.rejects(input.clickWorld(10, 10), takenBack);
    assert.deepEqual(sent, ['canvas:pointermove', 'canvas:mousemove']);
});

test('a hold set during typeInto stops it before the next character', async () => {
    reset();
    const el = element();
    onSend = (e) => { if (e.type === 'keyup') input.setHeld(true); };
    await assert.rejects(input.typeInto(el, '1234', { perCharMs: 1 }), takenBack);
    assert.equal(el.value, '1');
    assert.ok(!sent.includes('el:change'));
});

test('releaseAll releases only what is down, and late releases dispatch nothing', async () => {
    reset();
    input.keyDown('ArrowLeft');
    input.keyDown('e');
    input.keyUp('e');
    const click = input.clickWorld(10, 10, { holdMs: 160 });
    while (!sent.includes('canvas:mousedown')) await input.sleep(1);
    sent = [];
    input.setHeld(true);
    input.releaseAll();
    assert.deepEqual(sent, ['document:keyup:ArrowLeft', 'canvas:pointerup', 'canvas:mouseup']);
    sent = [];
    input.keyUp('ArrowLeft');
    await click;
    input.releaseAll();
    assert.deepEqual(sent, []);
});

test('take-back mid-walk: the walk sends no keyup over the player\'s own arrow', async () => {
    reset();
    const walk = bridge.walk('left', 20);
    companion.takeBack();
    assert.deepEqual(sent, ['document:keydown:ArrowLeft', 'document:keyup:ArrowLeft']);
    sent = [];
    await walk;
    assert.deepEqual(sent, []);
});

test('takeBack runs the cancels in order, once', () => {
    reset();
    input.keyDown('e');
    onSend = () => __order.push('release');
    companion.takeBack();
    assert.equal(companion.isHeld(), true);
    assert.deepEqual(__order, ['release', 'tapUse', 'gateWalk', 'cancelClickToMove', 'stopClickToMove']);
    companion.takeBack();
    assert.equal(__order.length, 5);
    companion.hold(false);
    assert.equal(companion.isHeld(), false);
});

test('a throwing or missing cancel does not stop the others', () => {
    reset();
    window.__clearPendingTapUse = () => { throw new Error('boom'); };
    delete window.__clearPendingGateWalk;
    const warn = console.warn;
    console.warn = () => {};
    try { companion.takeBack(); } finally { console.warn = warn; }
    assert.deepEqual(__order, ['cancelClickToMove', 'stopClickToMove']);
});

test('held, the direct pathfinder calls are not made and pending actions are left alone', async () => {
    reset();
    companion.takeBack();
    __order = [];
    window.__clearPendingTapUse = () => __order.push('tapUse');
    await assert.rejects(bridge.moveTo(200, 200, { pointer: false }), takenBack);
    await assert.rejects(bridge.moveTo(5000, 5000), takenBack);
    assert.deepEqual(__moves, []);
    assert.deepEqual(__order, []);
});

test('not held, both direct paths walk as before', async () => {
    reset();
    await bridge.moveTo(200, 200, { pointer: false });
    await bridge.moveTo(5000, 5000);
    assert.deepEqual(__moves, [[200, 200], [5000, 5000]]);
});

test('a take-back during a walk leaves a seated player seated', async () => {
    for (const [take, expected] of [[false, 1], [true, 0]]) {
        reset();
        let stood = 0;
        window.seating = { isSeated: () => true, standUp: () => { stood += 1; } };
        if (take) window.__duringMove = () => companion.takeBack();
        await bridge.moveTo(200, 200, { pointer: false });
        assert.equal(stood, expected);
    }
});

test('the counter and path request id are readable', () => {
    reset();
    assert.equal(companion.syntheticCount(), input.syntheticCount());
    assert.equal(companion.pathRequestId(), 7);
});

test('ringing() names the caller only while a call waits to be answered', () => {
    reset();
    assert.equal(companion.ringing(), null);
    const cases = [['ringing', false, 'amy'], ['held', false, 'amy'], ['connected', false, 'amy'],
        ['connected', true, null], ['ended', false, null]];
    for (const [state, opened, expected] of cases) {
        window.phoneRinger = { current: () => ({ npcId: 'amy', state, opened }) };
        assert.equal(companion.ringing(), expected, `${state} opened=${opened}`);
    }
    window.phoneRinger = { current: () => null };
    assert.equal(companion.ringing(), null);
    window.phoneRinger = { current: () => { throw new Error('gone'); } };
    assert.equal(companion.ringing(), null);
});
