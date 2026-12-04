// lockedHint on PIN and password pads: the hint shows once, as a neutral info toast (no "Locked"
// title, no error styling), as the pad opens and before the pad starts. A pad has no refusal
// before the first try. A lock with no hint opens its pad with no toast, and the pad's own
// refusal toasts do not repeat the hint.
// unlock-system.js is imported for real, with its browser-only imports stubbed.
// Run with: node test/js/pad-locked-hint.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const stubs = {
    '../utils/constants.js': dataUrl('export const DOOR_ALIGN_OVERLAP = 64;'),
    '../core/rooms.js': dataUrl('export const rooms = {};'),
    './doors.js': dataUrl('export function unlockDoor() {}'),
    './minigame-starters.js': dataUrl('export function startLockpickingMinigame() {} export function startKeySelectionMinigame() {} export function startPinMinigame() { globalThis.__log.push("pin"); } export function startPasswordMinigame() { globalThis.__log.push("password"); } export function startRansomwareDisplayMinigame() {} export function startBackupRecoveryMinigame() {} export function startInfusionPumpMinigame() {}'),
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
for (const [spec, url] of Object.entries(stubs)) src = src.split(`'${spec}'`).join(`'${url}'`);

globalThis.window = {};
globalThis.__log = [];
const { handleUnlock } = await import(dataUrl(src));

function run(lockType, extra = {}) {
    globalThis.__log = [];
    window.DISABLE_LOCKS = false;
    window.breakEscapeConfig = { gameId: 3 };
    window.gameAlert = (...a) => globalThis.__log.push(['alert', ...a]);
    handleUnlock({ scenarioData: { id: 'pad', name: 'Pad', locked: true, lockType, requires: '1234', ...extra } }, 'item');
    return globalThis.__log;
}

function runDoor(lockType, props = {}) {
    globalThis.__log = [];
    window.DISABLE_LOCKS = false;
    window.breakEscapeConfig = { gameId: 3 };
    window.gameAlert = (...a) => globalThis.__log.push(['alert', ...a]);
    handleUnlock({ doorProperties: { locked: true, lockType, requires: '1234', ...props } }, 'door');
    return globalThis.__log;
}

for (const [lockType, starter] of [['pin', 'pin'], ['password', 'password']]) {
    test(`${lockType} pad with a lockedHint shows one neutral info toast, then opens the pad`, () => {
        const log = run(lockType, { lockedHint: 'The code is on the whiteboard.' });
        assert.equal(log.length, 2, 'exactly one toast, then the pad');
        assert.deepEqual(log[0].slice(0, 4), ['alert', 'The code is on the whiteboard.', 'info', '']);
        assert.ok(log[0][4] > 0, 'has a duration');
        assert.equal(log[1], starter);
    });
    test(`${lockType} pad without a hint opens with no toast`, () => {
        assert.deepEqual(run(lockType), [starter]);
    });
    test(`${lockType} door with the hint on doorProperties shows it once`, () => {
        const log = runDoor(lockType, { lockedHint: 'Ask the caretaker.' });
        assert.equal(log.length, 2);
        assert.deepEqual(log[0].slice(0, 4), ['alert', 'Ask the caretaker.', 'info', '']);
        assert.equal(log[1], starter);
        assert.deepEqual(runDoor(lockType), [starter]);
    });
}

test('the pad refusal toasts do not repeat the hint the pad showed on open', () => {
    const m = readFileSync(join(js, 'systems/minigame-starters.js'), 'utf8');
    assert.match(m, /window\.gameAlert\("Failed to enter correct PIN\.", 'error', 'PIN Rejected', 3000\)/);
    assert.match(m, /window\.gameAlert\(rej\.message, 'error', rej\.title, 3000\)/);
    const pad = m.slice(m.indexOf("startMinigame('pin'"));
    assert.doesNotMatch(pad.slice(0, pad.indexOf('PASSWORD MINIGAME FAILED') + 900), /appendLockedHint/);
});
