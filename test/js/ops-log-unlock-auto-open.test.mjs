// A locked ops_log_terminal (a badge reader's log panel) opens its log as soon as the lock opens:
// the swipe and the open are one tap. Not for a late yes, a terminal on a PC desktop, a terminal
// with contents (a container), or when another minigame took over in the meantime.
// Run with: bin/test-js test/js/ops-log-unlock-auto-open.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'error']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const stubs = {
    '../utils/constants.js': dataUrl('export const DOOR_ALIGN_OVERLAP = 64;'),
    '../core/rooms.js': dataUrl('export const rooms = {};'),
    './doors.js': dataUrl('export function unlockDoor() {}'),
    './minigame-starters.js': dataUrl('export function startLockpickingMinigame() {} export function startKeySelectionMinigame() {} export function startPinMinigame() {} export function startPasswordMinigame() {} export function startRansomwareDisplayMinigame() {} export function startBackupRecoveryMinigame() {} export function startInfusionPumpMinigame() {}'),
    './ui-sounds.js': dataUrl('export function playUISound() {}'),
    '../utils/locked-hint.js': dataUrl(readFileSync(join(js, 'utils/locked-hint.js'), 'utf8')),
    '../utils/remote-host-text.js': dataUrl(readFileSync(join(js, 'utils/remote-host-text.js'), 'utf8')),
    '../minigames/biometrics/fingerprint-reader-minigame.js': dataUrl('export function startFingerprintReader() {}'),
    '../minigames/ble-scanner/ble-scanner-minigame.js': dataUrl('export function applyBlePairEffects() {}'),
    '../utils/lock-scope-refusal.js': dataUrl(readFileSync(join(js, 'utils/lock-scope-refusal.js'), 'utf8')),
    '../utils/dispense-on-unlock.js': dataUrl('export const wantsDispense = () => false; export const dispenseContents = async () => ({ ok: false }); export const afterContainerUnlock = async (d, o = {}) => { if (o.autoOpen !== false && o.openScreen) o.openScreen(); };'),
    './lockpick-catch.js': dataUrl('export function catchLockpickInView() { return false; } export function anyKeyMightFitLock() { return true; } export function lockKeyPinsOf() { return undefined; }')
};
let src = readFileSync(join(js, 'systems/unlock-system.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) {
    assert.ok(src.includes(`'${spec}'`), `unlock-system imports ${spec}`);
    src = src.split(`'${spec}'`).join(`'${url}'`);
}

globalThis.window = {};
const { unlockTarget } = await import(dataUrl(src));
window.eventDispatcher = { emit: () => {} };
window.setTimeout = setTimeout;

const opened = [];
const held = [];
window.openOpsLogTerminal = (s) => { opened.push(s); return true; };
window.expectPanelWithin = (ms) => held.push(ms);
window.dropHeldUnlockFeedback = () => {};

const wait = (ms) => new Promise(r => setTimeout(r, ms));
const terminal = (extra = {}) => ({ scenarioData: { id: 'door_log', type: 'ops_log_terminal', name: 'Door controller', lockType: 'rfid', locked: true, ...extra } });
const reset = () => { opened.length = 0; held.length = 0; delete window.MinigameFramework; };

test('an unlocked log terminal opens its log after the unlock toast', async () => {
    reset();
    const t = terminal();
    unlockTarget(t, 'item', null, {});
    assert.equal(t.scenarioData.locked, false);
    assert.deepEqual(opened, [], 'not at once: the Access Granted toast shows first');
    assert.deepEqual(held, [4000], 'the unlock toast is held until the panel opens');
    await wait(650);
    assert.deepEqual(opened, [t]);
});

test('a late yes (autoOpen false) leaves the log for the player to open', async () => {
    reset();
    const t = terminal();
    unlockTarget(t, 'item', null, {}, { autoOpen: false });
    assert.equal(t.scenarioData.locked, false);
    await wait(650);
    assert.deepEqual(opened, []);
    assert.deepEqual(held, []);
});

test('a terminal on a PC desktop is not opened over the desktop', async () => {
    reset();
    const t = terminal();
    t.pcScreen = {};
    unlockTarget(t, 'item', null, {});
    await wait(650);
    assert.deepEqual(opened, []);
});

test('another minigame opening in the meantime is left alone', async () => {
    reset();
    const t = terminal();
    unlockTarget(t, 'item', null, {});
    window.MinigameFramework = { currentMinigame: { name: 'phone-chat' } };
    await wait(650);
    assert.deepEqual(opened, []);
});

test('a non-terminal object, and a terminal with contents, keep the old behaviour', async () => {
    reset();
    unlockTarget({ scenarioData: { id: 'n', type: 'notes', name: 'Note', lockType: 'pin', locked: true } }, 'item', null, {});
    unlockTarget(terminal({ contents: [{ id: 'x' }] }), 'item', null, {});
    await wait(650);
    assert.deepEqual(opened, []);
});
