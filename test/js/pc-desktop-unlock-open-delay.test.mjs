// pc-return D1: after a PIN or password succeeds on a folder opened from a PC desktop, the
// room showed for 300-800 ms (the PC closed to make room for the pad, the pad closed, and
// unlockTarget waited a fixed 500 ms before opening the folder). From a PC desktop (the sprite
// carries pcScreen) the folder now opens straight after the pad closes; a lock in the world
// keeps the 500 ms, and the unlock toast still shows once either way. The real unlockTarget,
// notifications.js and MinigameFramework are loaded (same harness as toast-replay-slow-container).
// Run with: node --test test/js/pc-desktop-unlock-open-delay.test.mjs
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
const read = (rel) => readFileSync(join(js, rel), 'utf8');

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

const dir = mkdtempSync(join(tmpdir(), 'pc-open-delay-'));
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
const { unlockTarget, containerOpenDelayMs } = await imp('systems/unlock-system.js');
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

const UNLOCK = 'Unlock Successful';
let openedAt = null;

function reset() {
    drawn.length = 0;
    box.children = [];
    MF.currentMinigame = null;
    openedAt = null;
    T.clearExpectedPanel();
    window.eventDispatcher = { emit() {}, on() {} };
    window.handleContainerInteraction = () => { openedAt = Date.now(); MF.startMinigame('panel', null, {}); };
    window.startContainerMinigame = () => {};
    delete window.playerIsKnockedOut;
}

// A locked folder as the client holds it, optionally opened from a PC desktop
const folder = (pcScreen) => ({
    scenarioData: { id: 'archive', type: 'safe', name: 'Archive', locked: true, hasContents: true },
    ...(pcScreen ? { pcScreen: { name: 'Desk PC', pcId: 'desk_pc' } } : {})
});

// The live order: pad open, toast raised, pad closes, the unlock POST answers, unlockTarget runs
async function run(pcScreen) {
    reset();
    const f = folder(pcScreen);
    MF.startMinigame('panel', null, {});
    T.showNotification(UNLOCK, 'success', UNLOCK, 4000, { kind: 'feedback' });
    MF.endMinigame(true, null);
    f.scenarioData.contents = [{ id: 'doc_a' }];
    const t0 = Date.now();
    unlockTarget(f, 'item', undefined, { hasContents: true, contents: f.scenarioData.contents }, { method: 'pin' });
    await wait(150);
    const openedAfter = openedAt === null ? null : openedAt - t0;
    await wait(600);
    assert.ok(MF.currentMinigame, 'the folder opened in the end');
    MF.endMinigame(true, null);
    await wait(1500);
    return { openedAfter, toasts: count(UNLOCK) };
}

test('a folder unlocked from a PC desktop opens straight after the pad closes, toast shown once', async () => {
    const r = await run(true);
    assert.notEqual(r.openedAfter, null, 'opened within 150 ms (the old fixed 500 ms wait showed the room)');
    assert.ok(r.openedAfter < 150, `opened after ${r.openedAfter} ms`);
    assert.equal(r.toasts, 1);
});

test('control: a folder unlocked in the world keeps its 500 ms wait for the unlock message', async () => {
    const r = await run(false);
    assert.equal(r.openedAfter, null, 'not open at 150 ms');
    assert.equal(r.toasts, 1);
});

test('the open delay is 0 only for a sprite that came from a PC screen', () => {
    assert.equal(containerOpenDelayMs({ pcScreen: { pcId: 'x' } }), 0);
    assert.equal(containerOpenDelayMs({}), 500);
    assert.equal(containerOpenDelayMs(undefined), 500);
});
