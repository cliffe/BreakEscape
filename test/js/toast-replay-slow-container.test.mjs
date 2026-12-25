// Unlock toast shown twice (sis02_energy playtest, filing cabinet opened with a key): the
// toast is held while the key screen is open and the container is expected, but the
// expectation lasts a fixed 1500 ms. When the container takes longer than that to open (the
// server fetch for its contents), the held toast is shown, the container then opens within
// 300 ms and pulls it back as a "glimpse", and it is shown again when the container closes.
// The live order for a locked container (the server strips its contents, game.rb:9104-9107, so
// expectContainerAfterUnlock sets nothing): key screen open, toast raised, screen closes, the
// real unlockTarget runs after the POST, the container opens 500 ms later. The real
// unlockTarget, notifications.js, MinigameFramework and dispense-on-unlock.js are loaded; the
// old code is the same run with window.expectPanelWithin removed (it makes the call a no-op).
// Run with: node --test test/js/toast-replay-slow-container.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

// The notification container: what is on screen now, and every toast ever drawn
const drawn = [];
const box = {
    children: [],
    appendChild(n) { n.parentNode = box; box.children.push(n); drawn.push(n); },
    removeChild(n) { box.children = box.children.filter((c) => c !== n); n.parentNode = null; },
    querySelectorAll: () => [...box.children]
};
const el = () => ({
    classList: { add() {}, remove() {}, toggle() {} }, style: {}, dataset: {},
    set innerHTML(v) { this.html = v; },
    querySelector: () => ({ style: {}, addEventListener() {}, appendChild() {} }),
    hasAttribute: () => false, remove() {}
});
globalThis.window = {};
globalThis.document = {
    getElementById: (id) => (id === 'notification-container' ? box : null),
    createElement: el, createTextNode: (text) => ({ text }),
    querySelector: () => null, querySelectorAll: () => [],
    body: { appendChild() {}, classList: { toggle() {} } }
};

// Real modules copied into a temp dir with the imports unlock-system.js does not need stubbed
const dir = mkdtempSync(join(tmpdir(), 'toast-replay-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, read(rel));
put('utils/constants.js', 'export const DOOR_ALIGN_OVERLAP = 64;\n');
put('core/rooms.js', 'export const rooms = {};\n');
put('systems/doors.js', 'export function unlockDoor() {}\n');
put('systems/minigame-starters.js', ['startLockpickingMinigame', 'startKeySelectionMinigame', 'startPinMinigame', 'startPasswordMinigame',
    'startRansomwareDisplayMinigame', 'startBackupRecoveryMinigame', 'startInfusionPumpMinigame'].map((n) => `export function ${n}() {}`).join('\n'));
put('systems/ui-sounds.js', 'export function playUISound() {}\n');
put('minigames/biometrics/fingerprint-reader-minigame.js', 'export function startFingerprintReader() {}\n');
put('minigames/ble-scanner/ble-scanner-minigame.js', 'export function applyBlePairEffects() {}\n');
put('systems/lockpick-catch.js', 'export function catchLockpickInView() { return false; } export function anyKeyMightFitLock() { return true; } export function lockKeyPinsOf() { return undefined; }\n');
put('utils/locked-hint.js', ['appendLockedHint', 'appendRfidReaderCue', 'rfidReaderCueDuration', 'lockedHintDuration', 'showLockedHintToast', 'doorRefusalTitle', 'refusalOptions', 'lockItemId'].map((n) => `export function ${n}() {${n === 'lockItemId' ? ' return null;' : ''} }`).join('\n'));
put('utils/lock-scope-refusal.js', 'export async function unlockWithRouteRoomRetry() { return {}; }\n export const SECOND_STEP_CANCELLED = "second_step_cancelled"; export function lockScopeRefusalLine() { return null; } export function lockScopeRefusal() { return null; }\n');
put('utils/remote-host-text.js', ['remoteOffMessage', 'notRespondingMessage', 'unreachableMessage'].map((n) => `export function ${n}() {}`).join('\n'));
put('utils/display-dashes.js', 'export const displayDashes = (s) => s;\n');
put('ui/modal-stack.js', 'export const registerModal = () => () => {};\n');
put('minigames/container/container-item-image.js', 'export const takeStandIn = () => null;\n');
put('systems/inventory.js', 'export async function addToInventory() { return { ok: true }; }\nexport function inventoryImageKey(d) { return d?.type; }\n');
copy('utils/overlay-open.js');
copy('utils/dispense-on-unlock.js');
copy('systems/notifications.js');
copy('systems/unlock-system.js');
put('minigames/framework/base-minigame.js', 'export class MinigameScene {}\n');
copy('minigames/framework/minigame-manager.js');
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const T = await imp('systems/notifications.js');
const { MinigameFramework: MF } = await imp('minigames/framework/minigame-manager.js');
const { unlockTarget } = await imp('systems/unlock-system.js');
window.MinigameFramework = MF;
window.resumeKeyboardInput = () => {};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const count = (title) => drawn.filter((n) => n._toast?.message === title).length;

class Panel {
    constructor(container, params) { this.container = container; this.params = params; }
    init() {}
    start() {}
    cleanup() {}
}
MF.registeredScenes.panel = Panel;

const UNLOCK = 'Successfully unlocked with the correct key!';
const realExpectPanelWithin = window.expectPanelWithin;

function reset() {
    drawn.length = 0;
    box.children = [];
    MF.currentMinigame = null;
    T.clearExpectedPanel();
    window.expectPanelWithin = realExpectPanelWithin;
    window.eventDispatcher = { emit() {}, on() {} };
    window.handleContainerInteraction = () => { MF.startMinigame('panel', null, {}); };
    window.startContainerMinigame = () => {};
    delete window.playerIsKnockedOut;
}

// A locked cabinet as the client holds it: contents stripped, hasContents only
const cabinet = () => ({ scenarioData: { id: 'cab', type: 'filing_cabinet', name: 'Filing Cabinet', locked: true, hasContents: true } });

// The live order. rtt is the unlock POST round trip; the reply's contents land on the object
// (notifyServerUnlock does that) just before unlockTarget runs. oldCode removes the new call.
async function liveRun({ rtt, oldCode = false, contents = [{ id: 'doc_a' }], visitMs = 100 }) {
    reset();
    const cab = cabinet();
    // key screen open, the starter raises the toast: nothing to expect for a stripped container
    MF.startMinigame('panel', null, {});
    assert.equal(T.expectContainerAfterUnlock(cab, 'item'), false, 'stripped contents: no expectation from the starter');
    T.showNotification(UNLOCK, 'success', 'Unlock Successful', 4000, { kind: 'feedback' });
    MF.endMinigame(true, null);             // the key screen closes (400 ms settle)
    await wait(100 + rtt);                  // the 100 ms timer and the POST
    cab.scenarioData.contents = contents;
    if (oldCode) delete window.expectPanelWithin;
    unlockTarget(cab, 'item', undefined, { hasContents: true, contents }, { method: 'key' });
    await wait(500 + 50);                   // the container opens at +500 ms
    assert.ok(MF.currentMinigame, 'the container opened');
    await wait(visitMs);
    MF.endMinigame(true, null);
    await wait(1500);
    return count(UNLOCK);
}

test('live order: the real unlockTarget keeps the toast held until the container opens, shown once', async () => {
    for (const rtt of [50, 100, 200]) {
        assert.equal(await liveRun({ rtt }), 1, `rtt ${rtt}`);
    }
});

test('control, old code (no expectPanelWithin call): the same run draws the toast twice', async () => {
    const twice = [];
    for (const rtt of [50, 100, 200]) twice.push(await liveRun({ rtt, oldCode: true }));
    assert.ok(twice.includes(2), `old code never doubled the toast: ${twice}`);
});

test('control: the container opens inside an expectation, the toast shows once', async () => {
    reset();
    T.expectContainerAfterUnlock({ scenarioData: { contents: [{ id: 'a' }] } }, 'filing_cabinet');
    T.showNotification(UNLOCK, 'success', 'Unlock Successful', 4000, { kind: 'feedback' });
    await wait(500);
    MF.startMinigame('panel', null, {});
    await wait(100);
    MF.endMinigame(true, null);
    await wait(1200);
    assert.equal(count(UNLOCK), 1);
});

test('a toast that is really held (never shown) still shows after the panel closes', async () => {
    reset();
    MF.startMinigame('panel', null, {});
    T.showNotification('Door opened', 'success', 'Task Complete');
    await wait(400);
    assert.equal(drawn.length, 0);
    MF.endMinigame(true, null);
    await wait(1500);
    assert.equal(count('Door opened'), 1);
});

// m3: no panel will open, so the unlock toast must not wait out the 4 s hold
async function noPanelRun(setup) {
    reset();
    const cab = cabinet();
    setup(cab);
    let asked = 0;
    const real = window.expectPanelWithin;
    window.expectPanelWithin = (...a) => { asked++; return real(...a); };
    unlockTarget(cab, 'item', undefined, { hasContents: true, contents: cab.scenarioData.contents }, { method: 'key' });
    return asked;
}

test('already emptied container (contents []): no 4 s expectation, the toast shows at once', async () => {
    reset();
    const cab = cabinet();
    cab.scenarioData.contents = [];
    window.handleContainerInteraction = () => {};   // would only say "is empty"
    // Toast raised after unlockTarget: a 4 s expectation (the old code) would hold it past the 300 ms paint delay.
    unlockTarget(cab, 'item', undefined, { hasContents: true, contents: [] }, { method: 'key' });
    T.showNotification(UNLOCK, 'success', 'Unlock Successful', 4000, { kind: 'feedback' });
    await wait(T.RECENT_TOAST_MS + 30);   // info and success paint RECENT_TOAST_MS late; a 4 s hold would still be on
    assert.equal(count(UNLOCK), 1, 'drawn straight away, not held');
});

test('no expectation when no panel will open (empty contents, dispenses, knocked out, no container screen), one when it will', async () => {
    const withContents = (c) => { c.scenarioData.contents = [{ id: 'a' }]; };
    assert.equal(await noPanelRun((c) => { c.scenarioData.contents = []; }), 0, 'empty contents');
    assert.equal(await noPanelRun((c) => { withContents(c); c.scenarioData.dispenses = true; }), 0, 'dispenses');
    assert.equal(await noPanelRun((c) => { withContents(c); window.playerIsKnockedOut = () => true; }), 0, 'knocked out');
    assert.equal(await noPanelRun((c) => { withContents(c); delete window.startContainerMinigame; }), 0, 'no container screen');
    assert.equal(await noPanelRun((c) => { withContents(c); delete window.handleContainerInteraction; }), 0, 'no container handler');
    assert.equal(await noPanelRun((c) => { withContents(c); }), 1, 'a panel will open');
    assert.equal(await noPanelRun((c) => { withContents(c); }), 1);
    await wait(700);
});
