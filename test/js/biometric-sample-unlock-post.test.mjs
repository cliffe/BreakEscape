// SERVER_TRUST_FIX_PLAN.md S10: the fingerprint reader's accepted lift rides the unlock POST.
// The reader calls onAccepted(sample) with the lift trimmed to the fields the server keeps, and the
// biometric case of handleUnlock passes it to notifyServerUnlock, which posts biometricSamples: [sample]
// as the `extra` of ApiClient.unlock. A lock with requiresSample opens nothing when the server refuses.
// Run with: bin/test-js test/js/biometric-sample-unlock-post.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const { sampleForServer, BIOMETRIC_SERVER_SAMPLE_KEYS } = await import(pathToFileURL(join(js, 'systems/biometric-lock.js')).href);

const stubs = {
    '../utils/constants.js': dataUrl('export const DOOR_ALIGN_OVERLAP = 64;'),
    '../core/rooms.js': dataUrl('export const rooms = {};'),
    './doors.js': dataUrl('export function unlockDoor(door) { if (door.doorProperties) door.doorProperties.locked = false; }'),
    './minigame-starters.js': dataUrl('export function startLockpickingMinigame() {} export function startKeySelectionMinigame() {} export function startPinMinigame() {} export function startPasswordMinigame() {} export function startRansomwareDisplayMinigame() {} export function startBackupRecoveryMinigame() {} export function startInfusionPumpMinigame() {}'),
    './ui-sounds.js': dataUrl('export function playUISound() {}'),
    '../utils/locked-hint.js': dataUrl(readFileSync(join(js, 'utils/locked-hint.js'), 'utf8')),
    '../utils/remote-host-text.js': dataUrl(readFileSync(join(js, 'utils/remote-host-text.js'), 'utf8')),
    // The reader keeps the callback, so a test can accept a lift by hand
    '../minigames/biometrics/fingerprint-reader-minigame.js': dataUrl('export function startFingerprintReader(l, t, r, onAccepted) { globalThis.__accept = onAccepted; }'),
    '../minigames/ble-scanner/ble-scanner-minigame.js': dataUrl('export function applyBlePairEffects() {}'),
    '../utils/lock-scope-refusal.js': dataUrl(readFileSync(join(js, 'utils/lock-scope-refusal.js'), 'utf8')),
    '../utils/dispense-on-unlock.js': dataUrl('export const wantsDispense = () => false; export const dispenseContents = async () => ({ ok: false }); export const afterContainerUnlock = async () => {};'),
    './lockpick-catch.js': dataUrl('export function catchLockpickInView() { return false; } export function anyKeyMightFitLock() { return true; } export function lockKeyPinsOf() { return undefined; }')
};
let src = readFileSync(join(js, 'systems/unlock-system.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) {
    assert.ok(src.includes(`'${spec}'`), `unlock-system imports ${spec}`);
    src = src.split(`'${spec}'`).join(`'${url}'`);
}

globalThis.window = {};
const { handleUnlock, notifyServerUnlock } = await import(dataUrl(src));

let calls, alerts, events, answer;
function reset(next) {
    calls = []; alerts = []; events = []; answer = next; globalThis.__accept = null;
    for (const k of Object.keys(window)) delete window[k];
    Object.assign(window, {
        inventory: { items: [] },
        gameAlert: (...a) => alerts.push(a),
        expectContainerAfterUnlock: () => {},
        eventDispatcher: { emit: (n, d) => events.push([n, d]) },
        breakEscapeConfig: { gameId: 1 },
        gameScenario: { rooms: {} },
        ApiClient: {
            unlock: async (...a) => {
                calls.push(a);
                if (answer instanceof Error) throw answer;
                return answer;
            }
        }
    });
}
const settle = () => new Promise(r => setTimeout(r, 50));
const LIFT = { id: 's1', type: 'fingerprint', owner: 'Ann', ownerName: 'Ann', quality: 0.8, sourceRoomId: 'office',
               sourceObjectId: 'mug', collectedAt: '2026-12-04T10:00:00Z', imageData: 'data:image/png;base64,AAAA', ridges: [1, 2, 3] };
const object = (data) => ({ layer: 'L', scenarioData: { id: 'case', name: 'Case', locked: true, lockType: 'biometric', requires: 'Ann', ...data } });
const refusal = () => Object.assign(new Error('API Error: 422'), { status: 422, body: { success: false, message: 'Invalid attempt' } });

test('sampleForServer keeps only the server fields', () => {
    const out = sampleForServer(LIFT);
    assert.deepEqual(Object.keys(out).sort(), ['collectedAt', 'id', 'owner', 'ownerName', 'quality', 'sourceObjectId', 'sourceRoomId', 'type']);
    assert.ok(Object.keys(out).every(k => BIOMETRIC_SERVER_SAMPLE_KEYS.includes(k)));
    assert.equal(sampleForServer(null), null);
});

test('notifyServerUnlock posts biometricSamples: [sample] as extra', async () => {
    reset({ success: true, type: 'object' });
    const s = sampleForServer(LIFT);
    await notifyServerUnlock(object(), 'object', 'biometric', s);
    assert.equal(calls.length, 1);
    const [type, id, attempt, method, extra] = calls[0];
    assert.deepEqual([type, id, attempt, method], ['object', 'case', null, 'biometric']);
    assert.deepEqual(extra, { biometricSamples: [s] });
});

test('notifyServerUnlock without a sample posts four arguments, as before', async () => {
    reset({ success: true, type: 'object' });
    await notifyServerUnlock(object(), 'object', 'key');
    assert.equal(calls[0].length, 4);
});

test('the biometric case forwards the accepted sample into the POST body', async () => {
    reset({ success: true, type: 'object' });
    const o = object({ requiresSample: true });
    handleUnlock(o, 'object');
    assert.equal(typeof globalThis.__accept, 'function', 'the reader started');
    const s = sampleForServer(LIFT);
    globalThis.__accept(s);
    await settle();
    assert.deepEqual(calls[0][4], { biometricSamples: [s] });
    assert.equal(o.scenarioData.locked, false);
});

test('requiresSample: a server refusal opens nothing and says the reader rejected the print', async () => {
    reset(refusal());
    const o = object({ requiresSample: true });
    handleUnlock(o, 'object');
    globalThis.__accept(sampleForServer(LIFT));
    await settle();
    assert.equal(o.scenarioData.locked, true);
    assert.ok(alerts.some(a => a[1] === 'error' && /rejected the print/.test(a[0])), JSON.stringify(alerts));
    assert.ok(!events.some(e => e[0] === 'item_unlocked'));
});

test('requiresSample on a door rides doorProperties (doors.js copies it from the bootstrap room)', async () => {
    reset(refusal());
    // The bootstrap room stub carries requiresSample (Game#filtered_scenario_for_bootstrap keeps it) and
    // doors.js copies it into doorProperties; window.gameScenario is deliberately left without it.
    const door = { layer: 'L', doorProperties: { roomId: 'lobby', connectedRoom: 'vault', locked: true, lockType: 'biometric', requires: 'Ann', requiresSample: true } };
    handleUnlock(door, 'door');
    assert.equal(typeof globalThis.__accept, 'function', 'the reader started');
    globalThis.__accept(sampleForServer(LIFT));
    await settle();
    assert.equal(calls[0][4].biometricSamples[0].owner, 'Ann');
    assert.equal(door.doorProperties.locked, true);
    assert.ok(!events.some(e => e[0] === 'door_unlocked'));
    assert.ok(alerts.some(a => a[1] === 'error' && /rejected the print/.test(a[0])), JSON.stringify(alerts));
});

test('doors.js copies requiresSample and the threshold from the room into doorProperties', () => {
    const doors = readFileSync(join(js, 'systems/doors.js'), 'utf8');
    assert.match(doors, /requiresSample: lockProps\.requiresSample \?\? connectedRoomData\?\.requiresSample/);
    assert.match(doors, /biometricMatchThreshold: lockProps\.biometricMatchThreshold \?\? connectedRoomData\?\.biometricMatchThreshold/);
});

test('requiresSample: the unlock toast comes only after the server says yes', async () => {
    reset({ success: true, type: 'object' });
    handleUnlock(object({ requiresSample: true }), 'object');
    globalThis.__accept(sampleForServer(LIFT));
    await settle();
    assert.ok(alerts.some(a => a[1] === 'success' && /You unlocked the object/.test(a[0])), JSON.stringify(alerts));
    reset(refusal());
    handleUnlock(object({ requiresSample: true }), 'object');
    globalThis.__accept(sampleForServer(LIFT));
    await settle();
    assert.ok(!alerts.some(a => a[1] === 'success'), JSON.stringify(alerts));
});

test('the reader passes its accepted, trimmed lift to onAccepted', () => {
    const reader = readFileSync(join(js, 'minigames/biometrics/fingerprint-reader-minigame.js'), 'utf8');
    assert.match(reader, /this\.acceptedSample = sampleForServer\(matched \|\| sample\)/);
    assert.match(reader, /this\.onAccepted\(this\.acceptedSample \|\| null\)/);
});

// R2 n4: a network error is not a rejection
test('requiresSample: a network error says it could not reach the reader, and opens nothing', async () => {
    reset(new Error('Failed to fetch'));
    const o = object({ requiresSample: true });
    handleUnlock(o, 'object');
    globalThis.__accept(sampleForServer(LIFT));
    await settle();
    assert.equal(o.scenarioData.locked, true);
    assert.ok(alerts.some(a => a[1] === 'error' && /Couldn't reach the reader/.test(a[0])), JSON.stringify(alerts));
    assert.ok(!alerts.some(a => /rejected the print/.test(a[0])), JSON.stringify(alerts));
});

// R3 n1: a 5xx on a requiresSample lock is the server being down, not the reader rejecting the print
test('requiresSample: a 5xx answer reads as a reader/network problem, not a rejected print', async () => {
    reset(Object.assign(new Error('API Error: 500'), { status: 500, body: {} }));
    const o = object({ requiresSample: true });
    handleUnlock(o, 'object');
    globalThis.__accept(sampleForServer(LIFT));
    await settle();
    assert.equal(o.scenarioData.locked, true);
    assert.ok(alerts.some(a => a[1] === 'error' && /Couldn't reach the reader/.test(a[0])), JSON.stringify(alerts));
    assert.ok(!alerts.some(a => /rejected the print/.test(a[0])), JSON.stringify(alerts));
});
