// P10b-E5: unlockTarget adds `method` to door_unlocked and item_unlocked (explicit, else the lock type).
// Run with: bin/test-js test/js/unlock-method-payload.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'error']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.__unlockedDoors = [];
const stubs = {
    '../utils/constants.js': dataUrl('export const DOOR_ALIGN_OVERLAP = 64;'),
    '../core/rooms.js': dataUrl('export const rooms = {};'),
    // As the real unlockDoor, the door's own state is unlocked at once (doors.js props.locked = false)
    './doors.js': dataUrl('export function unlockDoor(door, roomData) { if (door.doorProperties) door.doorProperties.locked = false; globalThis.__unlockedDoors.push([door, roomData]); }'),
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
const {
    unlockTarget, handleUnlock
} = await import(dataUrl(src));

const events = [];
window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
window.setTimeout = setTimeout;

const door = (lockType) => ({ doorProperties: { roomId: 'a', connectedRoom: 'b', direction: 'north', lockType } });
const item = (lockType) => ({ scenarioData: { id: 'i', type: 'safe', name: 'Safe', lockType, contents: [] } });
const last = (name) => events.filter(e => e[0] === name).pop()[1];

test('door_unlocked carries the explicit method, else the lock type', () => {
    for (const m of ['key', 'lockpick', 'npc', 'rfid']) {
        unlockTarget(door('key'), 'door', null, {}, { method: m });
        assert.equal(last('door_unlocked').method, m);
    }
    for (const t of ['pin', 'password', 'biometric', 'bluetooth']) {
        unlockTarget(door(t), 'door', null, {});
        assert.equal(last('door_unlocked').method, t);
        assert.equal(last('door_unlocked').lockType, t);
    }
});

test('item_unlocked carries the explicit method, else the lock type', () => {
    for (const m of ['key', 'lockpick']) {
        unlockTarget(item('key'), 'item', null, {}, { method: m });
        assert.equal(last('item_unlocked').method, m);
    }
    unlockTarget(item('pin'), 'item', null, {});
    assert.equal(last('item_unlocked').method, 'pin');
});

test('a pass through an already-open keyed door does not report key', () => {
    // doors.js pre-load handshake: the door was not locked client-side
    unlockTarget(door('key'), 'door', null, {}, { method: 'unlocked' });
    assert.equal(last('door_unlocked').method, 'unlocked');
    assert.equal(last('door_unlocked').lockType, 'key');
    // the real handleUnlock paths for a door that is already open
    const d = door('key');
    handleUnlock(d, 'door', { handshake: { response: { success: true } } });
    assert.equal(last('door_unlocked').method, 'unlocked');
    assert.notEqual(last('door_unlocked').method, 'key');
    window.DISABLE_LOCKS = true;
    handleUnlock(door('pin'), 'door');
    delete window.DISABLE_LOCKS;
    assert.equal(last('door_unlocked').method, 'disabled');
});
