// Biometric, bluetooth and RFID unlocks say "unlocked" only after the server's yes (the key and
// lockpick cases were fixed in the same way: lock-step-late-success.test.mjs, locked-hint-refusals.test.mjs).
// For each case: no success toast and nothing open before the answer; a 422 shows a plain refusal
// line and opens nothing; a late yes shows the success toast and opens the target. The reader and
// copier overlays hold their own "granted" wording while the server is being asked.
// Run with: node test/js/rfid-bt-bio-server-first.test.mjs
import './helpers/phaser-alive-fs.mjs';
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
        export function startRansomwareDisplayMinigame() {} export function startBackupRecoveryMinigame(l, t, done) { globalThis.__cb.panel = done; }
        export function startInfusionPumpMinigame(l, t, done) { globalThis.__cb.panel = done; }`),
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

test('a request that got no answer is never titled or worded as a refusal: card, 5xx', async () => {
    for (const err of [networkError(), Object.assign(new Error('boom'), { status: 503 })]) {
        reset();
        window.inventory = { items: [keycard] };
        const o = object({ lockType: 'rfid', requires: 'card_a' });
        handleUnlock(o, 'object');
        release(err);
        await tick();
        assert.equal(failureAlerts().length, 1, JSON.stringify(alerts));
        assert.doesNotMatch(failureAlerts()[0].slice(0, 3).join(' '), /denied/i);
        assert.match(failureAlerts()[0][0], /Try again/);
        assert.ok(!opened(o));
        // the same lock can be asked again at once, and a yes opens it
        handleUnlock(o, 'object');
        release({ success: true });
        await tick();
        assert.ok(opened(o), 'the retry opens it');
    }
});

test('a dropped request says so on the pump, backup and BLE panels, which used to say nothing', async () => {
    for (const lockType of ['infusion_pump', 'backup_recovery', 'ble']) {
        for (const err of [networkError(), Object.assign(new Error('boom'), { status: 503 })]) {
            reset();
            window.inventory = { items: [scanner, { scenarioData: { type: 'ble_scanner', name: 'BLE' } }] };
            window.startBleScannerMinigame = (l, { onComplete }) => { globalThis.__cb.panel = onComplete; };
            const o = object({ lockType, requires: 'x' });
            handleUnlock(o, 'object');
            assert.ok(globalThis.__cb.panel, `${lockType} opens its panel`);
            globalThis.__cb.panel(true);
            release(err);
            await tick();
            assert.equal(failureAlerts().length, 1, `${lockType}: ${JSON.stringify(alerts)}`);
            assert.match(failureAlerts()[0][0], /Couldn't reach the lock\. Try again\./);
            assert.ok(!opened(o), `${lockType} stays locked`);
            handleUnlock(o, 'object');
            globalThis.__cb.panel(true);
            release({ success: true });
            await tick();
            assert.ok(opened(o), `${lockType}: the retry opens it`);
        }
    }
});

test('BLE: a paired device whose lock never opened asks the server again, with no scanner', async () => {
    reset();
    window.inventory = { items: [{ scenarioData: { type: 'ble_scanner', name: 'BLE' } }] };
    let scans = 0;
    // As the real scanner: it pairs, saves the device, and completes only while it is unpaired
    window.startBleScannerMinigame = (l, { onComplete }) => {
        scans++;
        if (window.gameState.bleDevices?.some(d => d.paired)) return;
        window.gameState.bleDevices = [{ mac: l.scenarioData.mac, paired: true }];
        onComplete(true);
    };
    const o = object({ lockType: 'ble', requires: 'x', mac: 'CC:DD' });
    handleUnlock(o, 'object');
    release(networkError());
    await tick();
    assert.match(failureAlerts()[0][0], /Try again/);
    handleUnlock(o, 'object');
    handleUnlock(o, 'object');
    assert.equal(unlockCalls.length, 2, 'a second tap while it waits asks once');
    release(refusal422());
    await tick();
    assert.equal(failureAlerts().length, 2, 'a real refusal is said too');
    assert.doesNotMatch(failureAlerts()[1][0], /reach/);
    assert.ok(!opened(o));
    handleUnlock(o, 'object');
    release({ success: true });
    await tick();
    assert.ok(opened(o));
    assert.equal(scans, 1);
    // another device's pairing opens nothing
    const other = object({ lockType: 'ble', requires: 'x', mac: 'EE:FF' });
    handleUnlock(other, 'object');
    assert.equal(scans, 2);
    assert.equal(unlockCalls.length, 3);
});

test('a door an NPC agreed to open: no answer is not "Access denied", a real refusal still is', async () => {
    const door = () => ({ doorProperties: { locked: true, lockType: 'npc', connectedRoom: 'lab', secondStep: { type: 'x' }, npcStepOpener: 'sam' } });
    for (const [err, line] of [
        [networkError(), /Couldn't reach the lock/],
        [Object.assign(new Error('boom'), { status: 502 }), /Couldn't reach the lock/],
        [refusal422(), /^Access denied$/]
    ]) {
        reset();
        handleUnlock(door(), 'door');
        await tick();
        release(err);
        await tick();
        assert.equal(failureAlerts().length, 1, JSON.stringify(alerts));
        assert.match(failureAlerts()[0][0], line);
    }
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
        '../../utils/locked-hint.js': abs('utils/locked-hint.js'),
        '../../utils/scroll-cue.js': abs('utils/scroll-cue.js')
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
test('reader overlay: an ordinary lock the server is asked about says "Print read. Checking…" and raises no unlock toast', () => {
    const { r, readerAlerts } = reader({ scenarioData: {} }, { asked: true });
    r.finishScan(LIFT);
    assert.equal(r.messages[0][0], 'Print read. Checking…');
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

test('bluetooth: a network error says the lock could not be reached, no success toast', async () => {
    reset([scanner]);
    const o = object({ lockType: 'bluetooth', requires: 'AA:BB' });
    handleUnlock(o, 'object');
    release(networkError());
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.ok(alerts.some(a => /Couldn't reach the lock/.test(a[0])), JSON.stringify(alerts));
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

test('rfid card: a network error says the lock could not be reached, nothing opens', async () => {
    reset([keycard]);
    const o = object({ lockType: 'rfid', requires: 'card_a' });
    handleUnlock(o, 'object');
    release(networkError());
    await tick();
    assert.deepEqual(successTexts(), []);
    assert.ok(alerts.some(a => /Couldn't reach the lock/.test(a[0])), JSON.stringify(alerts));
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
test('copier overlay: asked of the server, a read says "Card read.", not "Access Granted"', () => {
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
    assert.deepEqual(shown, ['Card read.']);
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

// ---- FIX1 (R1 minors) ---------------------------------------------------------------------
const failedEvents = () => events.filter(e => e[0] === 'door_unlock_failed');
const lockedDoor = (lockType, extra = {}) => ({ layer: 'L', doorProperties: { locked: true, lockType, requires: lockType === 'rfid' ? 'card_a' : 'AA:BB', roomId: 'a', connectedRoom: 'b', direction: 'north', ...extra } });

test('m1: a refused biometric lock shows its lockedHint once, and still emits biometric_missing', async () => {
    reset();
    const door = lockedDoor('biometric', { requires: 'priya', lockedHint: 'Try the lab.' });
    handleUnlock(door, 'door');
    globalThis.__cb.biometric({ owner: 'priya' });
    release(refusal422());
    await tick();
    const withHint = alerts.filter(a => /Try the lab/.test(a[0]));
    assert.equal(withHint.length, 1, JSON.stringify(alerts));
    assert.equal(failedEvents().length, 1, JSON.stringify(events));
    assert.equal(failedEvents()[0][1].reason, 'biometric_missing');
});

test('m2: a gated rfid lock the server refuses (PC off) says the scope line; a cancelled second step stays silent', async () => {
    reset([keycard]);
    const o = object({ lockType: 'rfid', requires: 'card_a', secondStep: { type: 'pin' } });
    handleUnlock(o, 'object');
    release(pcOff403());
    await tick();
    assert.equal(failureAlerts().length, 1, JSON.stringify(alerts));
    assert.ok(/PC is off/.test(failureAlerts()[0][0]), JSON.stringify(alerts));
    assert.ok(!opened(o));

    reset([keycard]);
    const o2 = object({ lockType: 'rfid', requires: 'card_a', secondStep: { type: 'pin' } });
    handleUnlock(o2, 'object');
    release(Object.assign(new Error('API Error: 403'), { status: 403, body: { success: false, reason: 'second_step_cancelled' } }));
    await tick();
    assert.deepEqual(alerts, []);
    assert.deepEqual(failedEvents(), []);
});

test('m2: a gated rfid 422 at the copier goes through the refusal path', async () => {
    reset([cloner]);
    const o = object({ lockType: 'rfid', requires: 'card_a', secondStep: { type: 'pin' } });
    handleUnlock(o, 'object');
    const refused = rfidParams.onComplete(true, { cardName: 'Copy A', emulated: true });
    release(refusal422());
    await refused;
    await tick();
    assert.equal(failureAlerts().length, 1, JSON.stringify(alerts));
    assert.ok(globalThis.__sounds.includes('reject'));
});

test('m3: rfid network error: only "Couldn\'t reach the lock", no buzz, no door_unlock_failed', async () => {
    reset([keycard]);
    handleUnlock(lockedDoor('rfid'), 'door');
    release(networkError());
    await tick();
    assert.ok(alerts.some(a => /Couldn't reach the lock/.test(a[0])), JSON.stringify(alerts));
    assert.ok(!globalThis.__sounds.includes('reject'));
    assert.deepEqual(failedEvents(), []);
});

test('m3: bluetooth network error emits no door_unlock_failed', async () => {
    reset([scanner]);
    handleUnlock(lockedDoor('bluetooth'), 'door');
    release(networkError());
    await tick();
    assert.ok(alerts.some(a => /Couldn't reach the lock/.test(a[0])), JSON.stringify(alerts));
    assert.deepEqual(failedEvents(), []);
});

test('m3: a scope refusal (PC off) emits no door_unlock_failed for rfid or bluetooth; a real refusal does', async () => {
    reset([keycard]);
    handleUnlock(lockedDoor('rfid'), 'door');
    release(pcOff403());
    await tick();
    assert.ok(/PC is off/.test(failureAlerts().map(a => a[0]).join(' ')), JSON.stringify(alerts));
    assert.deepEqual(failedEvents(), []);

    reset([scanner]);
    handleUnlock(lockedDoor('bluetooth'), 'door');
    release(pcOff403());
    await tick();
    assert.deepEqual(failedEvents(), []);

    reset([scanner]);
    handleUnlock(lockedDoor('bluetooth'), 'door');
    release(refusal422());
    await tick();
    assert.equal(failedEvents()[0]?.[1].reason, 'bluetooth_refused');
});

test('N1: online the fingerprint reader heading is "Print read", offline it stays "Accepted"', () => {
    const heads = [];
    const make = (asked) => {
        const { r } = reader({ scenarioData: {} }, { asked });
        r.setResult = Object.getPrototypeOf(r).setResult;
        r.resultElement = { append() {}, set textContent(v) {} , className: '' };
        return r;
    };
    // setResult builds DOM; capture the heading it chose instead
    const orig = globalThis.document;
    globalThis.document = { createElement: () => ({ setAttribute() {}, append(g, t) { if (t) heads.push(t.text); }, set textContent(v) {}, className: '' }), createTextNode: (text) => ({ text }) };
    try {
        make(true).finishScan(LIFT);
        make(false).finishScan(LIFT);
    } finally { globalThis.document = orig; }
    assert.deepEqual(heads, ['Print read', 'Accepted']);
});

test('m-b: while the server is asked the body line, LED and sound are neutral; offline they still confirm', () => {
    const run = (asked) => {
        const { r } = reader({ scenarioData: {} }, { asked });
        const leds = []; const sounds = [];
        r.setLed = (s) => leds.push(s);
        window.playUISound = (n) => sounds.push(n);
        r.finishScan(LIFT);
        return { body: r.messages[0][0], leds, sounds };
    };
    const online = run(true);
    assert.ok(!/accepted/i.test(online.body), online.body);
    assert.ok(!online.leds.includes('ok'), JSON.stringify(online.leds));
    assert.ok(!online.sounds.includes('confirm'), JSON.stringify(online.sounds));
    const offline = run(false);
    assert.ok(offline.leds.includes('ok'));
    assert.ok(offline.sounds.includes('confirm'));
});

test('m-a: a network error or a scope refusal on a biometric door emits no door_unlock_failed, and still shows its line', async () => {
    reset();
    handleUnlock(lockedDoor('biometric', { requires: 'priya' }), 'door');
    globalThis.__cb.biometric({ owner: 'priya' });
    release(networkError());
    await tick();
    assert.ok(alerts.some(a => /reach the reader/.test(a[0])), JSON.stringify(alerts));
    assert.deepEqual(failedEvents(), []);

    reset();
    handleUnlock(lockedDoor('biometric', { requires: 'priya' }), 'door');
    globalThis.__cb.biometric({ owner: 'priya' });
    release(pcOff403());
    await tick();
    assert.ok(/PC is off/.test(failureAlerts().map(a => a[0]).join(' ')), JSON.stringify(alerts));
    assert.deepEqual(failedEvents(), []);
});

test('m-c: a 403 room_not_reachable on rfid plays no buzz and emits no wrong_card', async () => {
    reset([keycard]);
    handleUnlock(lockedDoor('rfid'), 'door');
    release(Object.assign(new Error('API Error: 403'), { status: 403, body: { success: false, reason: 'room_not_reachable' } }));
    await tick();
    assert.ok(!globalThis.__sounds.includes('reject'), JSON.stringify(globalThis.__sounds));
    assert.deepEqual(failedEvents(), []);
});

const gatedRfid = () => object({ lockType: 'rfid', requires: 'card_a', secondStep: { type: 'pin' } });
test('N-b: gated rfid offline stays silent', async () => {
    reset([keycard]);
    delete window.ApiClient;
    handleUnlock(gatedRfid(), 'object');
    await tick();
    assert.deepEqual(failureAlerts(), [], JSON.stringify(alerts));
    assert.ok(!globalThis.__sounds.includes('reject'));
    assert.deepEqual(failedEvents(), []);
});
test('N-b: gated rfid network error says "Couldn\'t reach the lock", no buzz, no event', async () => {
    reset([keycard]);
    handleUnlock(gatedRfid(), 'object');
    release(networkError());
    await tick();
    assert.ok(alerts.some(a => /Couldn't reach the lock/.test(a[0])), JSON.stringify(alerts));
    assert.ok(!globalThis.__sounds.includes('reject'));
    assert.deepEqual(failedEvents(), []);
});
test('N-b: gated rfid scope refusal shows the scope line with no buzz and no event', async () => {
    reset([keycard]);
    handleUnlock(gatedRfid(), 'object');
    release(pcOff403());
    await tick();
    assert.ok(/PC is off/.test(failureAlerts().map(a => a[0]).join(' ')), JSON.stringify(alerts));
    assert.ok(!globalThis.__sounds.includes('reject'), JSON.stringify(globalThis.__sounds));
    assert.deepEqual(failedEvents(), []);
});
