// A locked ops_log_terminal (a badge reader's log panel) opens its log as soon as the lock opens:
// the swipe and the open are one tap. Not for a late yes, a terminal on a PC desktop, a terminal
// with contents (a container), or when another minigame took over in the meantime.
// Run with: bin/test-js test/js/ops-log-unlock-auto-open.test.mjs
import './helpers/phaser-alive-fs.mjs';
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

// ── minors from the R1 review ────────────────────────────────────────────────
const dropped = [];
const cleared = [];
window.dropHeldUnlockFeedback = (id) => dropped.push(id);
window.clearExpectedPanel = () => cleared.push(true);
const resetAll = () => {
    reset();
    dropped.length = 0;
    cleared.length = 0;
    delete window.ApiClient;
    delete window.breakEscapeConfig;
    delete window.playerIsKnockedOut;
    window.openOpsLogTerminal = (s) => { opened.push(s); return true; };
};

test('with a server to ask, an undefined answer (a swallowed refusal) does not open the log', async () => {
    resetAll();
    window.ApiClient = {};
    window.breakEscapeConfig = { gameId: 7 };
    const t = terminal();
    unlockTarget(t, 'item', null, undefined);
    await wait(650);
    assert.deepEqual(opened, []);
    assert.deepEqual(held, [], 'no hold for a panel that will not open');
    assert.deepEqual(dropped, []);
});

test('without a server (no ApiClient) an undefined answer still opens the log', async () => {
    resetAll();
    const t = terminal();
    unlockTarget(t, 'item', null, undefined);
    await wait(650);
    assert.deepEqual(opened, [t]);
});

test('locks disabled for testing answer undefined by design and still open the log', async () => {
    resetAll();
    window.ApiClient = {};
    window.breakEscapeConfig = { gameId: 7 };
    const t = terminal();
    unlockTarget(t, 'item', null, undefined, { method: 'disabled' });
    await wait(650);
    assert.deepEqual(opened, [t]);
});

test('an answer with success:false does not open the log', async () => {
    resetAll();
    window.ApiClient = {};
    window.breakEscapeConfig = { gameId: 7 };
    const t = terminal();
    unlockTarget(t, 'item', null, { success: false });
    await wait(650);
    assert.deepEqual(opened, []);
    assert.deepEqual(held, []);
});

test('with a server to ask, a real yes (success:true) opens the log', async () => {
    resetAll();
    window.ApiClient = {};
    window.breakEscapeConfig = { gameId: 7 };
    const t = terminal();
    unlockTarget(t, 'item', null, { success: true });
    await wait(650);
    assert.deepEqual(opened, [t]);
});

test('a knocked-out player gets no hold and no open', async () => {
    resetAll();
    window.playerIsKnockedOut = () => true;
    const t = terminal();
    unlockTarget(t, 'item', null, {});
    assert.equal(t.scenarioData.locked, false);
    await wait(650);
    assert.deepEqual(opened, []);
    assert.deepEqual(held, []);
    assert.deepEqual(dropped, []);
});

test('the held unlock toast is dropped for this terminal id once the log is open', async () => {
    resetAll();
    window.openOpsLogTerminal = (s) => { opened.push(s); window.MinigameFramework = { currentMinigame: { name: 'ops-log' } }; return true; };
    const t = terminal();
    unlockTarget(t, 'item', null, {});
    await wait(650);
    assert.deepEqual(opened, [t]);
    assert.deepEqual(dropped, ['door_log']);
    assert.deepEqual(cleared, []);
});

test('a knockout inside the 500 ms (opener refuses, no panel) keeps the toast and releases the hold', async () => {
    resetAll();
    // openOpsLogTerminal says true even when startMinigame refused: only currentMinigame tells
    unlockTarget(terminal(), 'item', null, {});
    await wait(650);
    assert.equal(opened.length, 1, 'the opener was tried');
    assert.deepEqual(dropped, [], 'the Access Granted toast is not dropped');
    assert.deepEqual(cleared, [true], 'the hold is released at once');
});

test('a cancelled second step opens nothing and holds nothing', async () => {
    resetAll();
    const t = terminal();
    unlockTarget(t, 'item', null, { secondStepCancelled: true });
    await wait(650);
    assert.equal(t.scenarioData.locked, true, 'still locked');
    assert.deepEqual(opened, []);
    assert.deepEqual(held, []);
});

// ── fixes from the R1 follow-up review ───────────────────────────────────────
test('m3: ApiClient loaded but no gameId (the server was never asked) still opens the log', async () => {
    resetAll();
    window.ApiClient = {};
    const t = terminal();
    unlockTarget(t, 'item', null, undefined);
    await wait(650);
    assert.deepEqual(opened, [t]);
});

test('m2: a second tap inside the window already opened this log: the held toast is dropped, nothing opens twice', async () => {
    resetAll();
    const t = terminal();
    unlockTarget(t, 'item', null, {});
    window.MinigameFramework = { currentMinigame: { _sceneType: 'ops-log', params: { sprite: t } } };
    await wait(650);
    assert.deepEqual(opened, [], 'not opened again');
    assert.deepEqual(dropped, ['door_log']);
});

test('m2: a different minigame in the window leaves the held toast alone', async () => {
    resetAll();
    const t = terminal();
    unlockTarget(t, 'item', null, {});
    window.MinigameFramework = { currentMinigame: { _sceneType: 'pin', params: {} } };
    await wait(650);
    assert.deepEqual(dropped, []);
});
