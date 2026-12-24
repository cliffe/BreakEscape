// window.__test.dismissBlockingUi (test-bridge/index.js). Hardening item 6: a click that
// lands on a real button but leaves the page still blocked (the overlay did not close, or it
// revealed a second one) used to answer ok:true with stillBlocked:true, so a caller that trusts
// `ok` carried on against a blocked UI. It now returns ok:false reason 'still-blocked-after-dismiss'.
// This regresses that branch: state.js (detectBlockingUi) and the DOM are stubbed so the second
// detect reports a lingering blocker, and the real index.js bridge is imported and driven.
// Run with: bin/test-js test/js/test-bridge-dismiss.test.mjs
import './helpers/phaser-alive-fs.mjs';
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
    'export const sessionOverlayShowing = () => !!globalThis.__session;\n' +
    'export const sessionOverlayButtons = () => globalThis.__sessBtns || [];\n' +
    ['getState', 'scanNearby', 'activeMinigameSummary', 'interactionMenuState', 'solveStandingPoint',
     'engineInteractDistance', 'plainNearestEntity', 'roomContents', 'doorways']
        .map(n => `export const ${n} = () => null;`).join('\n') + '\n');

writeFileSync(join(sysBridge, 'input.js'),
    'export const setHeld = () => {};\nexport const isHeld = () => false;\nexport const releaseAll = () => {};\n' +
    'export const assertLive = () => {};\nexport const syntheticCount = () => 0;\n' +
    'export const disabledState = (el) => el?.greyed || null;\n' +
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
writeFileSync(join(dir, 'core/player.js'), 'export const movePlayerToPoint = () => {};\nexport const stopClickToMove = () => {};\nexport const getPlayerPathRequestId = () => 0;\n');

// A minimal DOM: a chain of nested nodes (level 0 is the panel under the click point, higher
// levels are its ancestors, the top one sits under <body>). Each node answers querySelectorAll
// with the buttons at its own level and below, which is what a real subtree would. The selector
// string is ignored on purpose: index.js decides what is a close control in JavaScript over
// className / aria-label / tagName, and that is the logic under test.
const rect = (w) => () => ({ left: 0, top: 0, width: w, height: 20 });
const mkBtn = (label, o = {}) => ({
    innerText: label,
    tagName: o.tag || 'BUTTON',
    className: o.cls || '',
    disabled: !!o.disabled,
    __hidden: !!o.hidden,
    getAttribute: (n) => (n === 'aria-label' ? (o.aria ?? null) : n === 'role' ? (o.role ?? null) : null),
    getBoundingClientRect: rect(o.width ?? 50),
});
const button = mkBtn('OK');
const resumeBtn = mkBtn('Resume');
const LEVELS = 8;
const nodes = [];
for (let i = 0; i < LEVELS; i++) {
    nodes.push({
        level: i,
        closest: () => nodes[0],
        get parentElement() { return i + 1 < LEVELS ? nodes[i + 1] : globalThis.document.body; },
        contains: (el) => el === globalThis.__host && i >= (globalThis.__hostLevel ?? 99),
        querySelectorAll: () => {
            const by = globalThis.__byLevel || {};
            const out = [];
            for (let l = 0; l <= i; l++) out.push(...(by[l] || (l === 0 ? [button] : [])));
            return out;
        }
    });
}
const panel = nodes[0];
const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) };
globalThis.document = {
    querySelector: (sel) => {
        if (sel.includes('canvas')) return canvas;
        if (sel === '#game-container') return globalThis.__host || null;
        if (globalThis.__menuOpen && sel === '#game-menu-overlay.visible') {
            return { querySelector: (s) => (s === '.game-menu-resume' ? resumeBtn : null) };
        }
        return null;
    },
    getElementById: (id) => (id === 'ending-check-overlay' && globalThis.__ending
        ? { querySelectorAll: () => globalThis.__ending } : null),
    elementsFromPoint: () => [panel],
    body: {}
};
globalThis.window = {
    game: { sys: { game: { canvas } } },
    getComputedStyle: (el) => ({ visibility: el.__hidden ? 'hidden' : 'visible', display: 'block' })
};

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
const mk = (label, cls = '', o = {}) => mkBtn(label, { cls, ...o });
// byLevel: { 0: [...], 2: [...] } puts buttons at that depth of the chain
function withButtons(list, byLevel) {
    globalThis.__byLevel = byLevel || { 0: list };
    globalThis.__clickLog = [];
    globalThis.__menuOpen = false;
    globalThis.__session = false; globalThis.__ending = null; globalThis.__sessBtns = null;
    globalThis.__host = null; globalThis.__hostLevel = undefined;
}

test('waiting kiosk: the X is clicked, "I\'m done at the desk" is not', async () => {
    withButtons([mk('Close objectives'), mk('x', 'minigame-close-button'), mk("I'm done at the desk")]);
    detectSequence([{ kind: 'overlay' }]);
    const r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, ['x']);
    assert.equal(r.ok, true);
});

test('finished kiosk card: the X is clicked, "Read the debrief again" is not', async () => {
    withButtons([mk('Read the debrief again'), mk('x', 'minigame-close-button')]);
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
    withButtons([mk("I'm done at the desk"), mk('x', 'minigame-close-button')]);
    detectSequence([{ kind: 'overlay' }]);
    await bridge.dismissBlockingUi('done at the desk');
    assert.deepEqual(globalThis.__clickLog, ["I'm done at the desk"]);
});

// ---- The real selector logic (review R1 M1, m1, m2, m4) ----
const settle = () => detectSequence([{ kind: 'overlay' }]);

test('a -closed status div and a "Close anyway" button before the X are not clicked', async () => {
    withButtons([
        mk('Round closed', 'lf-status-closed', { tag: 'DIV' }),
        mk('Closed', 'pp-closed', { tag: 'LI' }),
        mk('Note', 'backup-recovery-outcome-close-note', { tag: 'DIV' }),
        mk('Close anyway', 'tri-close-leave minigame-button'),
        mk('Keep going', 'tri-close-keep minigame-button'),
        mk('x', 'minigame-close-button'),
    ]);
    settle();
    const r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, ['x']);
    assert.equal(r.ok, true);
});

test('with no engine X, only a "-close" class button counts; "Close anyway" alone is ambiguous', async () => {
    withButtons([mk('Close anyway', 'cf-close-leave minigame-button'), mk('Keep going', 'cf-close-keep minigame-button')]);
    settle();
    let r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, []);
    assert.equal(r.reason, 'ambiguous-blocking-ui');
    withButtons([mk('Close anyway')]);
    settle();
    r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, [], 'a lone "Close anyway" is not close-like');
    assert.equal(r.reason, 'ambiguous-blocking-ui');
    withButtons([mk('Close the phone')]);
    settle();
    r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, [], 'close plus a qualifier is not close-like');
    withButtons([mk('\u00d7', 'bv-close-btn')]);
    settle();
    r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, ['\u00d7'], 'a real -close class X is pressed');
});

test('priority: minigame-close-button beats aria-label Close beats a -close class button', async () => {
    withButtons([mk('c', 'mw-close-btn'), mk('', '', { aria: 'Close' }), mk('x', 'minigame-close-button')]);
    settle();
    await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, ['x']);
    withButtons([mk('c', 'mw-close-btn'), mk('', '', { aria: 'Close' })]);
    settle();
    await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, ['']);
});

test('an icon-only button with just aria-label Close is the X', async () => {
    withButtons([mk("I'm done at the desk"), mk('', '', { aria: 'Close' })]);
    settle();
    const r = await bridge.dismissBlockingUi();
    assert.equal(globalThis.__clickLog.length, 1);
    assert.notEqual(globalThis.__clickLog[0], "I'm done at the desk");
    assert.equal(r.ok, true);
});

test('hidden, zero-width and disabled X buttons are skipped', async () => {
    withButtons([
        mk('h', 'minigame-close-button', { hidden: true }),
        mk('w', 'minigame-close-button', { width: 0 }),
        mk('d', 'minigame-close-button', { disabled: true }),
        mk("I'm done at the desk"),
    ]);
    settle();
    const r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, []);
    assert.equal(r.reason, 'ambiguous-blocking-ui');
});

test('non-button elements with the X class are never the target', async () => {
    withButtons([mk('x', 'minigame-close-button', { tag: 'DIV' }), mk('Read the debrief again')]);
    settle();
    const r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, []);
    assert.equal(r.reason, 'ambiguous-blocking-ui');
});

test('the X in a sibling subtree is found by the climb, within four ancestors', async () => {
    withButtons(null, { 0: [mk("I'm done at the desk")], 3: [mk('x', 'minigame-close-button')] });
    settle();
    let r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, ['x']);
    withButtons(null, { 0: [mk("I'm done at the desk")], 5: [mk('x', 'minigame-close-button')] });
    settle();
    r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, [], 'five hops up is out of range');
    assert.equal(r.reason, 'ambiguous-blocking-ui');
});

test('the climb refuses to cross an ancestor that holds #game-container', async () => {
    withButtons(null, { 0: [mk("I'm done at the desk")], 2: [mk('x', 'minigame-close-button')] });
    globalThis.__host = {}; globalThis.__hostLevel = 2;
    settle();
    const r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, [], 'a HUD control above the host is out of bounds');
    assert.equal(r.reason, 'ambiguous-blocking-ui');
});

test('session overlay: only its own buttons, an X among them is pressed, links never', async () => {
    withButtons([mk('Load session #4', 'minigame-close-button')]);
    globalThis.__session = true;
    globalThis.__sessBtns = [mk('Resume'), mk('Start over'), mk('New Session')];
    settle();
    let r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, [], 'no X in the session buttons: ambiguous, nothing clicked');
    assert.equal(r.reason, 'ambiguous-blocking-ui');
    assert.deepEqual(r.labels, ['Resume', 'Start over', 'New Session']);
    globalThis.__sessBtns = [mk('Resume'), mk('x', 'minigame-close-button')];
    settle();
    r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, ['x']);
});

test('ending question: its own X is pressed; Keep going / End are not; no X is ambiguous', async () => {
    withButtons([mk('Elsewhere', 'minigame-close-button')]);
    globalThis.__ending = [mk('Keep going'), mk('End the mission'), mk('x', 'minigame-close-button')];
    settle();
    let r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, ['x']);
    globalThis.__clickLog = [];
    globalThis.__ending = [mk('Keep going'), mk('End the mission')];
    settle();
    r = await bridge.dismissBlockingUi();
    assert.deepEqual(globalThis.__clickLog, []);
    assert.equal(r.reason, 'ambiguous-blocking-ui');
});
