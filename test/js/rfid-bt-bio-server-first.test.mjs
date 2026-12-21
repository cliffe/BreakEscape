// Biometric, bluetooth and RFID unlocks say "unlocked" only after the server's yes (the key and
// lockpick cases were fixed in the same way: lock-step-late-success.test.mjs, locked-hint-refusals.test.mjs).
// For each case: no success toast and nothing open before the answer; a 422 shows a plain refusal
// line and opens nothing; a late yes shows the success toast and opens the target. The reader and
// copier overlays hold their own "granted" wording while the server is being asked.
// Run with: node test/js/rfid-bt-bio-server-first.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const abs = (rel) => pathToFileURL(join(js, rel)).href;

function stubbed(file, stubs) {
    let src = readFileSync(join(js, file), 'utf8');
    for (const [spec, url] of Object.entries(stubs)) {
        assert.ok(src.includes(`'${spec}'`), `${file} imports ${spec}`);
        src = src.split(`'${spec}'`).join(`'${url}'`);
    }
    return src;
}

globalThis.__cb = {};
globalThis.window = {};
const { handleUnlock } = await import(dataUrl(stubbed('systems/unlock-system.js', {
    '../utils/constants.js': dataUrl('export const DOOR_ALIGN_OVERLAP = 64;'),
    '../core/rooms.js': dataUrl('export const rooms = {};'),
    './doors.js': dataUrl('export function unlockDoor(door) { if (door.doorProperties) door.doorProperties.locked = false; }'),
    './minigame-starters.js': dataUrl(`
        export function startLockpickingMinigame() {} export function startKeySelectionMinigame() {}
        export function startPinMinigame() {} export function startPasswordMinigame() {}
        export function startRansomwareDisplayMinigame() {} export function startBackupRecoveryMinigame() {}
        export function startInfusionPumpMinigame() {}`),
    './ui-sounds.js': dataUrl('export function playUISound(n) { (globalThis.__sounds = globalThis.__sounds || []).push(n); }'),
    '../utils/locked-hint.js': dataUrl(readFileSync(join(js, 'utils/locked-hint.js'), 'utf8')),
    '../utils/remote-host-text.js': dataUrl(readFileSync(join(js, 'utils/remote-host-text.js'), 'utf8')),
    '../minigames/biometrics/fingerprint-reader-minigame.js': dataUrl('export function startFingerprintReader(l, t, r, onAccepted, onRefused) { globalThis.__cb.biometric = onAccepted; }'),
    '../minigames/ble-scanner/ble-scanner-minigame.js': dataUrl('export function applyBlePairEffects() {}'),
    '../utils/lock-scope-refusal.js': dataUrl(readFileSync(join(js, 'utils/lock-scope-refusal.js'), 'utf8')),
    '../utils/dispense-on-unlock.js': dataUrl('export const wantsDispense = () => false; export const dispenseContents = async () => ({ ok: false }); export const afterContainerUnlock = async () => {};'),
    './lockpick-catch.js': dataUrl('export function catchLockpickInView() { return false; } export function anyKeyMightFitLock() { return true; } export function lockKeyPinsOf() { return undefined; }')
})));

let alerts, events, release, rfidParams, unlockCalls;
// The answer is held until release(answer) so a test can look at the world before the server speaks.
function reset(items = []) {
    alerts = []; events = []; unlockCalls = []; rfidParams = null;
    globalThis.__cb = {}; globalThis.__sounds = [];
    for (const k of Object.keys(window)) delete window[k];
    const pending = [];
    release = (answer) => pending.shift()(answer);
    Object.assign(window, {
        inventory: { items },
        gameAlert: (...a) => alerts.push(a),
        expectContainerAfterUnlock: () => {},
        eventDispatcher: { emit: (name, data) => events.push([name, data]) },
        breakEscapeConfig: { gameId: 1 },
        lockRef: (d) => d.card_id || d.id || d.name,
        startRFIDMinigame: (l, t, p) => { rfidParams = p; },
        gameState: { bluetoothDevices: [{ mac: 'AA:BB', name: 'Tag', signalStrength: -40 }] },
        ApiClient: {
            unlock: (...a) => {
                unlockCalls.push(a);
                return new Promise((resolve, reject) => pending.push((answer) => answer instanceof Error ? reject(answer) : resolve(answer)));
            }
        }
    });
}
const tick = () => new Promise(r => setTimeout(r, 150));
const refusal422 = () => Object.assign(new Error('API Error: 422'), { status: 422, body: { success: false, message: 'Invalid attempt' } });
const pcOff403 = () => Object.assign(new Error('API Error: 403'), { status: 403, body: { success: false, reason: 'off', message: 'x' } });
const networkError = () => Object.assign(new Error('offline'), {});
const object = (data) => ({ layer: 'L', scenarioData: { id: 'locker', name: 'Locker', locked: true, ...data } });
const opened = (o) => o.scenarioData.locked === false;
const successTexts = () => alerts.filter(a => a[1] === 'success').map(a => a[0]);
const failureAlerts = () => alerts.filter(a => a[1] === 'error' || a[1] === 'warning');
const keycard = { scenarioData: { type: 'keycard', card_id: 'card_a', name: 'Card A' } };
const cloner = { scenarioData: { type: 'rfid_cloner', name: 'Cloner', saved_cards: [{ card_id: 'card_a', name: 'Copy A' }] } };
const scanner = { scenarioData: { type: 'bluetooth_scanner', name: 'BT' } };

// ---- biometric -------------------------------------------------------------------------
test('biometric: nothing is said or opened before the answer; a late yes says it and opens', async () => {
    reset();
    const o = object({ lockType: 'biometric', requires: 'priya' });
    handleUnlock(o, 'object');
    globalThis.__cb.biometric({ owner: 'priya' });
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.ok(!opened(o));
    release({ success: true });
    await tick();
    assert.deepEqual(successTexts(), ['You unlocked the object.']);
    assert.ok(opened(o));
});

test('biometric: a 422 shows a refusal line, no success toast, stays locked', async () => {
    reset();
    const o = object({ lockType: 'biometric', requires: 'priya' });
    handleUnlock(o, 'object');
    globalThis.__cb.biometric({ owner: 'priya' });
    release(refusal422());
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.equal(failureAlerts().length, 1, JSON.stringify(alerts));
    assert.ok(!opened(o));
});

test('biometric: a refusal with a scope reason (PC off) says why, not "the print was rejected"', async () => {
    reset();
    const o = object({ lockType: 'biometric', requires: 'priya' });
    handleUnlock(o, 'object');
    globalThis.__cb.biometric({ owner: 'priya' });
    release(pcOff403());
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.equal(failureAlerts().length, 1, JSON.stringify(alerts));
    assert.ok(/PC is off/.test(failureAlerts().map(a => a[0]).join(' ')), JSON.stringify(alerts));
    assert.ok(!opened(o));
});

test('biometric: a network error keeps the reader wording', async () => {
    reset();
    const o = object({ lockType: 'biometric', requires: 'priya' });
    handleUnlock(o, 'object');
    globalThis.__cb.biometric({ owner: 'priya' });
    release(networkError());
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.ok(alerts.some(a => /reach the reader/.test(a[0])), JSON.stringify(alerts));
    assert.ok(!opened(o));
});

// ---- the fingerprint reader overlay ----------------------------------------------------
const { FingerprintReaderMinigame } = await (async () => {
    globalThis.window = window;
    return import(dataUrl(stubbed('minigames/biometrics/fingerprint-reader-minigame.js', {
        '../framework/base-minigame.js': dataUrl('export class MinigameScene { complete() {} }'),
        '../../systems/biometric-lock.js': abs('systems/biometric-lock.js'),
        '../../systems/biometric-samples.js': dataUrl('export const normaliseSample = (s) => s;'),
        '../dusting/fingerprint-generator.js': dataUrl('export const generatePrint = () => ({}); export const drawPrint = () => {}; export const patternForOwner = () => "loop";'),
        './fingerprint-reader-helpers.js': abs('minigames/biometrics/fingerprint-reader-helpers.js'),
        './fingerprint-art.js': dataUrl('export const applyArtSlot = () => {};'),
        '../../utils/display-dashes.js': dataUrl('export const displayDashes = (s) => s;'),
        '../../utils/locked-hint.js': abs('utils/locked-hint.js')
    })));
})();
const LIFT = { id: 's1', owner: 'Ann', ownerName: 'Ann', quality: 0.9, identified: true };
function reader(lockable, { asked }) {
    const readerAlerts = [];
    for (const k of Object.keys(window)) delete window[k];
    window.gameScenario = { rooms: {} };
    window.gameAlert = (...a) => readerAlerts.push(a);
    if (asked) { window.ApiClient = {}; window.breakEscapeConfig = { gameId: 1 }; }
    const r = Object.create(FingerprintReaderMinigame.prototype);
    Object.assign(r, { lockable, lockType: 'object', requires: 'Ann', threshold: 0.4, samples: [LIFT], messages: [], timers: [], _timers: [], cards: [] });
    r.setResult = (message, result) => r.messages.push([message, result]);
    r.setLed = () => {}; r.markSuccessPending = () => {}; r.after = () => {}; r.complete = () => {};
    return { r, readerAlerts };
}
test('reader overlay: an ordinary lock the server is asked about says "Print accepted." and raises no unlock toast', () => {
    const { r, readerAlerts } = reader({ scenarioData: {} }, { asked: true });
    r.finishScan(LIFT);
    assert.equal(r.messages[0][0], 'Print accepted.');
    assert.deepEqual(readerAlerts, []);
});
test('reader overlay: with no server to ask (offline) it still says it itself', () => {
    const { r, readerAlerts } = reader({ scenarioData: {} }, { asked: false });
    r.finishScan(LIFT);
    assert.ok(readerAlerts.some(a => a[1] === 'success'));
});

// ---- bluetooth -------------------------------------------------------------------------
test('bluetooth: no toast and nothing open before the answer; a late yes says it and opens', async () => {
    reset([scanner]);
    const o = object({ lockType: 'bluetooth', requires: 'AA:BB' });
    handleUnlock(o, 'object');
    assert.deepEqual(successTexts(), [], 'before the answer');
    assert.ok(!opened(o));
    release({ success: true });
    await tick();
    assert.equal(successTexts().length, 1);
    assert.ok(opened(o));
});

test('bluetooth: a 422 shows a refusal line, no success toast, stays locked', async () => {
    reset([scanner]);
    const o = object({ lockType: 'bluetooth', requires: 'AA:BB' });
    handleUnlock(o, 'object');
    release(refusal422());
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.equal(failureAlerts().length, 1, JSON.stringify(alerts));
    assert.ok(!opened(o));
});

test('bluetooth: a network error says it could not verify, no success toast', async () => {
    reset([scanner]);
    const o = object({ lockType: 'bluetooth', requires: 'AA:BB' });
    handleUnlock(o, 'object');
    release(networkError());
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.ok(alerts.some(a => /verify access/.test(a[0])), JSON.stringify(alerts));
    assert.ok(!opened(o));
});

test('bluetooth: with no server to ask (offline) it still opens and says so at once', async () => {
    reset([scanner]);
    delete window.ApiClient;
    const o = object({ lockType: 'bluetooth', requires: 'AA:BB' });
    handleUnlock(o, 'object');
    await tick();
    assert.equal(successTexts().length, 1);
    assert.ok(opened(o));
});

// ---- rfid: a held keycard ---------------------------------------------------------------
test('rfid card: no toast, sound or open before the answer; a late yes says it and opens', async () => {
    reset([keycard]);
    const o = object({ lockType: 'rfid', requires: 'card_a' });
    handleUnlock(o, 'object');
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.ok(!globalThis.__sounds.includes('door_release'));
    assert.ok(!opened(o));
    release({ success: true });
    await tick();
    assert.deepEqual(successTexts(), ['Door opened with Card A']);
    assert.ok(globalThis.__sounds.includes('door_release'));
    assert.ok(opened(o));
});

test('rfid card: a 422 shows a refusal line, no granted toast or release sound, stays locked', async () => {
    reset([keycard]);
    const o = object({ lockType: 'rfid', requires: 'card_a' });
    handleUnlock(o, 'object');
    release(refusal422());
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.ok(!globalThis.__sounds.includes('door_release'));
    assert.equal(failureAlerts().length, 1, JSON.stringify(alerts));
    assert.ok(!opened(o));
});

test('rfid card: a network error says it could not verify, nothing opens', async () => {
    reset([keycard]);
    const o = object({ lockType: 'rfid', requires: 'card_a' });
    handleUnlock(o, 'object');
    release(networkError());
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.ok(alerts.some(a => /verify access/.test(a[0])), JSON.stringify(alerts));
    assert.ok(!opened(o));
});

// ---- rfid: a saved copy at the copier ----------------------------------------------------
test('rfid copy: no toast before the answer; a 422 refuses; a late yes says it and opens', async () => {
    reset([cloner]);
    let o = object({ lockType: 'rfid', requires: 'card_a' });
    handleUnlock(o, 'object');
    assert.ok(rfidParams, 'the copier opened');
    const done = rfidParams.onComplete(true, { cardName: 'Copy A', emulated: true });
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.ok(!opened(o));
    release({ success: true });
    await done;
    await tick();
    assert.equal(successTexts().length, 1);
    assert.ok(opened(o));

    reset([cloner]);
    o = object({ lockType: 'rfid', requires: 'card_a' });
    handleUnlock(o, 'object');
    const refused = rfidParams.onComplete(true, { cardName: 'Copy A', emulated: true });
    release(refusal422());
    await refused;
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.ok(!globalThis.__sounds.includes('door_release'));
    assert.equal(failureAlerts().length, 1, JSON.stringify(alerts));
    assert.ok(!opened(o));
});

// ---- the copier overlay ------------------------------------------------------------------
const rfidMod = await import(dataUrl(stubbed('minigames/rfid/rfid-minigame.js', {
    '../framework/base-minigame.js': dataUrl('export class MinigameScene { constructor(c, p) { this.params = p; } }'),
    './rfid-ui.js': dataUrl('export class RFIDUIRenderer {} export const clonerNameInSentence = () => "";'),
    './rfid-data.js': dataUrl('export class RFIDDataManager {}'),
    './rfid-animations.js': dataUrl('export class RFIDAnimations {}'),
    './rfid-attacks.js': dataUrl('export class MIFAREAttackManager {}'),
    './rfid-protocols.js': dataUrl('export const detectProtocol = () => "EM4100";')
})));
test('copier overlay: asked of the server, a read says "Card Read", not "Access Granted"', () => {
    for (const k of Object.keys(window)) delete window[k];
    let started;
    window.MinigameFramework = { mainGameScene: {}, startMinigame: (n, c, p) => { started = p; } };
    window.ApiClient = {}; window.breakEscapeConfig = { gameId: 1 };
    rfidMod.startRFIDMinigame({ scenarioData: {} }, 'object', { mode: 'unlock', requiredCardIds: ['card_a'] });
    const shown = [];
    const m = Object.create(rfidMod.RFIDMinigame.prototype);
    Object.assign(m, {
        params: started, requiredCardIds: ['card_a'], accessList: false, hasCloner: true, isLockingAttempt: true,
        secondStep: started.secondStep === true, holdGrant: started.holdGrant === true,
        ui: { showSuccess: (t) => shown.push(t) }, animations: { showTapSuccess() {} }, holdSuccess() {}
    });
    window.isCardRevoked = () => false;
    m.handleCardTap({ scenarioData: { card_id: 'card_a', name: 'Card A' } });
    assert.deepEqual(shown, ['Card Read']);
});

test('rfid card at a door: a 422 reports door_unlock_failed (wrong_card) and the door stays locked', async () => {
    reset([keycard]);
    const door = { layer: 'L', doorProperties: { locked: true, lockType: 'rfid', requires: 'card_a', roomId: 'a', connectedRoom: 'b', direction: 'north' } };
    handleUnlock(door, 'door');
    release(refusal422());
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.ok(events.some(e => e[0] === 'door_unlock_failed' && e[1].reason === 'wrong_card'), JSON.stringify(events));
    assert.equal(door.doorProperties.locked, true);
});
