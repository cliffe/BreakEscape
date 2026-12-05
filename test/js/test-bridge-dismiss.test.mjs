// window.__test.dismissBlockingUi (test-bridge/index.js). Hardening item 6: a click that
// lands on a real button but leaves the page still blocked (the overlay did not close, or it
// revealed a second one) used to answer ok:true with stillBlocked:true, so a caller that trusts
// `ok` carried on against a blocked UI. It now returns ok:false reason 'still-blocked-after-dismiss'.
// This regresses that branch: state.js (detectBlockingUi) and the DOM are stubbed so the second
// detect reports a lingering blocker, and the real index.js bridge is imported and driven.
// Run with: bin/test-js test/js/test-bridge-dismiss.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const bridgeSrc = join(here, '../../public/break_escape/js/systems/test-bridge');
const dir = mkdtempSync(join(tmpdir(), 'bridge-dismiss-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const sysBridge = join(dir, 'systems/test-bridge');
mkdirSync(sysBridge, { recursive: true });
mkdirSync(join(dir, 'utils'), { recursive: true });
mkdirSync(join(dir, 'core'), { recursive: true });

// The one real module under test.
writeFileSync(join(sysBridge, 'index.js'), readFileSync(join(bridgeSrc, 'index.js'), 'utf8'));

// detectBlockingUi is driven per test off a global; the rest are inert named exports so
// index.js's imports resolve. sessionOverlayShowing stays false so the single button is clicked.
writeFileSync(join(sysBridge, 'state.js'),
    'export const detectBlockingUi = () => globalThis.__detect();\n' +
    'export const sessionOverlayShowing = () => false;\n' +
    'export const sessionOverlayButtons = () => [];\n' +
    ['getState', 'scanNearby', 'activeMinigameSummary', 'interactionMenuState', 'solveStandingPoint',
     'engineInteractDistance', 'plainNearestEntity', 'roomContents', 'doorways']
        .map(n => `export const ${n} = () => null;`).join('\n') + '\n');

writeFileSync(join(sysBridge, 'input.js'),
    'export const sleepFrames = async () => {};\n' +
    'export const sleep = async () => {};\n' +
    'export const clickElement = (el) => { globalThis.__clicked = true; (globalThis.__clickLog ||= []).push(el && el.innerText); if (el && el.innerText === "Resume") globalThis.__menuOpen = false; };\n' +
    ['clickWorld', 'pressKey', 'keyDown', 'keyUp', 'worldToClient', 'isWorldPointOnScreen', 'getScene']
        .map(n => `export const ${n} = () => {};`).join('\n') + '\n');

writeFileSync(join(sysBridge, 'wait.js'),
    ['waitUntil', 'waitForGlobal', 'waitForEvent', 'waitForMovementEnd', 'waitFrames',
     'waitForMinigame', 'waitForMinigameClosed'].map(n => `export const ${n} = () => {};`).join('\n') + '\n');

writeFileSync(join(sysBridge, 'log.js'),
    'export const logAction = () => {};\nexport const logNote = () => {};\n' +
    'export const installEventCapture = () => true;\n' +
    ['drain', 'peek', 'clear', 'currentSeq', 'eventsSince'].map(n => `export const ${n} = () => null;`).join('\n') + '\n');

writeFileSync(join(sysBridge, 'minigames.js'), 'export const minigameBridge = {};\n');
writeFileSync(join(sysBridge, 'access.js'), 'export const accessBridge = {};\n');
writeFileSync(join(sysBridge, 'network.js'), 'export const networkBridge = {};\n');
writeFileSync(join(sysBridge, 'wifi-panel.js'), 'export const wifiPanelBridge = {};\n');
writeFileSync(join(sysBridge, 'combat.js'), 'export const combatBridge = {};\n');
writeFileSync(join(sysBridge, 'lock-step.js'), 'export const lockStepBridge = {};\n');
writeFileSync(join(sysBridge, 'pick-lock.js'), readFileSync(join(bridgeSrc, 'pick-lock.js'), 'utf8'));
writeFileSync(join(sysBridge, 'door-reason.js'), readFileSync(join(bridgeSrc, 'door-reason.js'), 'utf8'));
writeFileSync(join(sysBridge, 'throttle.js'), 'export const throttleFps = async () => ({}); export const unthrottleFps = async () => ({});\n');
writeFileSync(join(sysBridge, 'aim.js'), 'export const chooseAimPoint = () => null;\nexport const rivalsAt = () => [];\n');
writeFileSync(join(dir, 'systems/tap-pick.js'), 'export const opaqueAt = () => true;\n');
writeFileSync(join(dir, 'utils/constants.js'), 'export const INTERACTION_RANGE = 1;\nexport const DOOR_INTERACTION_RANGE = 1;\n');
writeFileSync(join(dir, 'utils/overlay-open.js'), 'export const workstationPopupOpen = () => false;\n');
writeFileSync(join(dir, 'systems/interaction-reach.js'), 'export const reachX = () => 0;\nexport const reachY = () => 0;\n');
writeFileSync(join(dir, 'systems/interaction-walls.js'), 'export const wallClearFrom = () => true;\nexport const sameRoomFrom = () => true;\n');
writeFileSync(join(dir, 'core/player.js'), 'export const movePlayerToPoint = () => {};\n');

// A minimal DOM: one overlay panel holding one button, over a sized canvas.
const button = { innerText: 'OK', getBoundingClientRect: () => ({ left: 0, top: 0, width: 50, height: 20 }) };
const resumeBtn = { innerText: 'Resume', getBoundingClientRect: () => ({ left: 0, top: 0, width: 50, height: 20 }) };
// Tests can swap the panel's buttons via globalThis.__buttons; a button with __close:true
// matches the close-control selector the way .minigame-close-button / [class*=-close] do.
const CLOSE_SEL = '.minigame-close-button';
const panel = {
    closest: () => panel,
    querySelectorAll: (sel) => {
        const list = globalThis.__buttons || [button];
        return String(sel).includes(CLOSE_SEL) ? list.filter(b => b.__close) : list;
    }
};
const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) };
globalThis.document = {
    querySelector: (sel) => {
        if (sel.includes('canvas')) return canvas;
        if (globalThis.__menuOpen && sel === '#game-menu-overlay.visible') {
            return { querySelector: (s) => (s === '.game-menu-resume' ? resumeBtn : null) };
        }
        return null;
    },
    elementsFromPoint: () => [panel],
    body: {}
};
globalThis.window = { game: { sys: { game: { canvas } } } };

const bridge = (await import(pathToFileURL(join(sysBridge, 'index.js')))).default;

// A sequence of detectBlockingUi() answers: first the guard (truthy to enter), then the post-click read.
function detectSequence(answers) {
    let i = 0;
    globalThis.__detect = () => (i < answers.length ? answers[i++] : null);
}

test('a click that leaves a second blocker returns ok:false, not ok:true (item 6 regression)', async () => {
    // guard sees a blocker; after the click a second blocker remains
    detectSequence([{ kind: 'overlay' }, { kind: 'overlay-2' }]);
    globalThis.__clicked = false;
    const r = await bridge.dismissBlockingUi();
    assert.equal(globalThis.__clicked, true, 'the real button was clicked');
    assert.equal(r.ok, false, 'a lingering blocker is reported as a failure, so a caller stops');
    assert.equal(r.reason, 'still-blocked-after-dismiss');
    assert.equal(r.stillBlocked, true);
    assert.deepEqual(r.blocker, { kind: 'overlay-2' }, 'the new blocker is handed back');
});

test('a click that clears the page returns ok:true with stillBlocked:false', async () => {
    detectSequence([{ kind: 'overlay' }]); // nothing left after the click
    const r = await bridge.dismissBlockingUi();
    assert.equal(r.ok, true);
    assert.equal(r.stillBlocked, false);
    assert.equal(r.clicked, 'OK');
});

test('nothing to dismiss answers ok:true nothingToDismiss', async () => {
    detectSequence([]); // no blocker at all
    const r = await bridge.dismissBlockingUi();
    assert.deepEqual(r, { ok: true, nothingToDismiss: true });
});

test('a game menu left open behind the dismiss is resumed, not left up', async () => {
    detectSequence([{ kind: 'overlay' }]);
    globalThis.__clickLog = [];
    globalThis.__menuOpen = true;
    const r = await bridge.dismissBlockingUi();
    assert.equal(r.ok, true);
    assert.equal(r.closedGameMenu, true);
    assert.deepEqual(globalThis.__clickLog, ['OK', 'Resume'], 'the real Resume button is clicked after the dismiss');
    assert.equal(globalThis.__menuOpen, false);
});

test('no game menu open: no Resume click and no closedGameMenu flag', async () => {
    detectSequence([{ kind: 'overlay' }]);
    globalThis.__clickLog = [];
    globalThis.__menuOpen = false;
    const r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, ['OK']);
    assert.equal(r.closedGameMenu, undefined);
});

test('enterRoom clears a stray game menu before checking for blocking UI', async () => {
    detectSequence([]);
    globalThis.__clickLog = [];
    globalThis.__menuOpen = true;
    globalThis.window.player = null; // stops right after the guards: no-player
    const r = await bridge.enterRoom('room_b');
    assert.equal(r.reason, 'no-player');
    assert.deepEqual(globalThis.__clickLog, ['Resume']);
});

// ---- No-label dismiss must never press a real game action (ca16 kiosk, 2026-12) ----
const mk = (label, close = false) => ({
    innerText: label,
    __close: close,
    matches: () => close,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 50, height: 20 }),
});
function withButtons(list) { globalThis.__buttons = list; globalThis.__clickLog = []; globalThis.__menuOpen = false; }

test('waiting kiosk: the X is clicked, "I\'m done at the desk" is not', async () => {
    withButtons([mk('Close objectives'), mk('x', true), mk("I'm done at the desk")]);
    detectSequence([{ kind: 'overlay' }]);
    const r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, ['x']);
    assert.equal(r.ok, true);
});

test('finished kiosk card: the X is clicked, "Read the debrief again" is not', async () => {
    withButtons([mk('Read the debrief again'), mk('x', true)]);
    detectSequence([{ kind: 'overlay' }]);
    const r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, ['x']);
    assert.equal(r.ok, true);
});

test('a lone close-like button is clicked', async () => {
    for (const label of ['Close', 'OK', 'Continue', 'Got it', 'Done reading', 'Dismiss']) {
        withButtons([mk(label)]);
        detectSequence([{ kind: 'overlay' }]);
        const r = await bridge.dismissBlockingUi();
        assert.deepEqual(globalThis.__clickLog, [label], label);
        assert.equal(r.ok, true);
    }
});

test('a lone action button is not clicked: ambiguous-blocking-ui with the labels', async () => {
    withButtons([mk('Read the debrief again')]);
    detectSequence([{ kind: 'overlay' }]);
    const r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, []);
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'ambiguous-blocking-ui');
    assert.deepEqual(r.labels, ['Read the debrief again']);
});

test('several action buttons and no close control: still ambiguous, nothing clicked', async () => {
    withButtons([mk("I'm done at the desk"), mk('Read the debrief again')]);
    detectSequence([{ kind: 'overlay' }]);
    const r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, []);
    assert.equal(r.reason, 'ambiguous-blocking-ui');
});

test('labelMatch path is unchanged: an explicit label clicks that button even over an X', async () => {
    withButtons([mk("I'm done at the desk"), mk('x', true)]);
    detectSequence([{ kind: 'overlay' }]);
    await bridge.dismissBlockingUi('done at the desk');
    assert.deepEqual(globalThis.__clickLog, ["I'm done at the desk"]);
});
