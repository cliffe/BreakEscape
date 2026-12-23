// E-NP client: a warded key lock (pickable: false) is never offered the lockpick: no pick
// minigame, no "Switch to Lockpicking" on the key screen, and its line shown instead.
// Also pins that the needs layer's own runtime `pickable` is a different thing.
// Run with: bin/test-js test/js/warded-lock-client.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'error', 'warn']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const stubAll = (src, stubs) => {
    for (const [spec, url] of Object.entries(stubs)) {
        assert.ok(src.includes(`'${spec}'`), `imports ${spec}`);
        src = src.split(`'${spec}'`).join(`'${url}'`);
    }
    return src;
};

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.__calls = [];
const unlockSrc = stubAll(read('systems/unlock-system.js'), {
    '../utils/constants.js': dataUrl('export const DOOR_ALIGN_OVERLAP = 64;'),
    '../core/rooms.js': dataUrl('export const rooms = {};'),
    './doors.js': dataUrl('export function unlockDoor() {}'),
    './minigame-starters.js': dataUrl(`export function startLockpickingMinigame(...a) { globalThis.__calls.push(['pick', ...a]); }
        export function startKeySelectionMinigame(...a) { globalThis.__calls.push(['keys', ...a]); }
        export function startPinMinigame() {} export function startPasswordMinigame() {} export function startRansomwareDisplayMinigame() {}
        export function startBackupRecoveryMinigame() {} export function startInfusionPumpMinigame() {}`),
    './ui-sounds.js': dataUrl('export function playUISound() {}'),
    '../utils/locked-hint.js': dataUrl(read('utils/locked-hint.js')),
    '../utils/remote-host-text.js': dataUrl(read('utils/remote-host-text.js')),
    '../minigames/biometrics/fingerprint-reader-minigame.js': dataUrl('export function startFingerprintReader() {}'),
    '../minigames/ble-scanner/ble-scanner-minigame.js': dataUrl('export function applyBlePairEffects() {}'),
    '../utils/lock-scope-refusal.js': dataUrl('export async function unlockWithRouteRoomRetry() { if (globalThis.__throw) throw globalThis.__throw; return { ok: true }; } export const SECOND_STEP_CANCELLED = "second_step_cancelled"; export function lockScopeRefusalLine() { return null; } export function lockScopeRefusal() { return null; }'),
    '../utils/dispense-on-unlock.js': dataUrl('export const wantsDispense = () => false; export const dispenseContents = async () => ({ ok: false }); export const afterContainerUnlock = async () => {};'),
    './lockpick-catch.js': dataUrl('export function catchLockpickInView() { return false; } export function anyKeyMightFitLock() { return true; } export function lockKeyPinsOf() { return undefined; }')
});
const { handleUnlock, notifyServerUnlock, unlockTarget, wardedLockMessage, WARDED_DEFAULT_MESSAGE } = await import(dataUrl(unlockSrc));

const keyItem = { scenarioData: { type: 'key', name: 'k' } };
const pickItem = { scenarioData: { type: 'lockpick' } };
const door = (extra = {}) => ({
    layer: null,
    doorProperties: { locked: true, lockType: 'key', requires: 'loft_key', roomId: 'a', connectedRoom: 'b', ...extra }
});
const box = (extra = {}) => ({
    layer: null,
    scenarioData: { id: 'box', type: 'safe', name: 'Box', locked: true, lockType: 'key', requires: 'loft_key', ...extra }
});

function run(lockable, type, items) {
    globalThis.__calls.length = 0;
    const alerts = [];
    window.inventory = { items };
    window.gameAlert = (...a) => alerts.push(a);
    window.eventDispatcher = { emit() {} };
    window.npcManager = null;
    window.lockRef = (d) => d?.name || null;
    handleUnlock(lockable, type);
    return { calls: globalThis.__calls.map((c) => c[0]), call: globalThis.__calls[0], alerts };
}

test('a warded door with a lockpick and no key offers no pick and shows the default line', () => {
    const r = run(door({ pickable: false }), 'door', [pickItem]);
    assert.deepEqual(r.calls, []);
    assert.equal(r.alerts.length, 1);
    assert.match(r.alerts[0][0], new RegExp(WARDED_DEFAULT_MESSAGE));
});

test('a warded container shows its own wardedMessage', () => {
    const r = run(box({ pickable: false, wardedMessage: 'Only the key.' }), 'item', [pickItem]);
    assert.deepEqual(r.calls, []);
    assert.match(r.alerts[0][0], /Only the key\./);
});

test('a warded lock with a key goes to the key screen, which is told to offer no pick', () => {
    const r = run(door({ pickable: false }), 'door', [keyItem, pickItem]);
    assert.deepEqual(r.calls, ['keys']);
    assert.equal(typeof r.call[6].onWrongKey, 'function');
    assert.equal(r.call[6].noPick, true);
});

test('an ordinary key lock is unchanged: pick minigame, or key screen with the pick switch allowed', () => {
    assert.deepEqual(run(door(), 'door', [pickItem]).calls, ['pick']);
    assert.deepEqual(run(door({ pickable: true }), 'door', [pickItem]).calls, ['pick']);
    const r = run(door(), 'door', [keyItem, pickItem]);
    assert.deepEqual(r.calls, ['keys']);
    assert.equal(typeof r.call[6].onWrongKey, 'function');
    assert.equal(r.call[6].noPick, false);
});

test('no key and no pick on a warded lock still gets a refusal line', () => {
    const r = run(door({ pickable: false }), 'door', []);
    assert.deepEqual(r.calls, []);
    assert.equal(r.alerts.length, 1);
});

test('wardedLockMessage: key locks only, locked only, blank message falls back', () => {
    assert.equal(wardedLockMessage(door({ pickable: false })), WARDED_DEFAULT_MESSAGE);
    assert.equal(wardedLockMessage(box({ pickable: false, lockType: undefined })), WARDED_DEFAULT_MESSAGE);
    assert.equal(wardedLockMessage(box({ pickable: false, wardedMessage: '  ' })), WARDED_DEFAULT_MESSAGE);
    assert.equal(wardedLockMessage(door({ pickable: null })), null);
    for (const lockType of ['pin', 'password', 'rfid', 'biometric', 'combination']) {
        assert.equal(wardedLockMessage(box({ pickable: false, lockType })), null, lockType);
    }
    assert.equal(wardedLockMessage(box({ pickable: false, locked: false })), null);
    assert.equal(wardedLockMessage(null), null);
});

test('a not_pickable 403 shows the server line and opens nothing locally', async () => {
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    window.eventDispatcher = { emit() {} };
    window.ApiClient = {};
    window.breakEscapeConfig = { gameId: 1 };
    const err = Object.assign(new Error('403'), { status: 403, body: { success: false, reason: 'not_pickable', message: 'Fine wards.' } });
    globalThis.__throw = err;
    const lockable = box({ pickable: false });
    const answer = await notifyServerUnlock(lockable, 'item', 'lockpick');
    globalThis.__throw = null;
    window.ApiClient = undefined;
    assert.equal(answer.success, false);
    assert.match(alerts[0][0], /Fine wards\./);
    unlockTarget(lockable, 'item', null, answer, { method: 'lockpick' });
    assert.equal(lockable.scenarioData.locked, true, 'the lock is not opened locally');
});

test('a warded lock keeps its lockedHint in the refusal line', () => {
    const r = run(door({ pickable: false, lockedHint: 'Siobhan keeps the key.' }), 'door', [pickItem]);
    assert.match(r.alerts[0][0], /too fine to pick/);
    assert.match(r.alerts[0][0], /Siobhan keeps the key\./);
});

test('the key screen takes noPick and drops the switch to lockpicking', () => {
    const src = read('systems/minigame-starters.js');
    assert.match(src, /unlockTargetCallback, opts = \{\}\)/);
    assert.match(src, /canSwitchToPickMode: !opts\.noPick && /);
});

test('doors carry pickable and wardedMessage from their room into doorProperties', () => {
    const src = read('systems/doors.js');
    assert.match(src, /pickable: lockProps\.pickable \?\? connectedRoomData\?\.pickable \?\? null/);
    assert.match(src, /wardedMessage: lockProps\.wardedMessage \?\? connectedRoomData\?\.wardedMessage \?\? null/);
});

// Regression: the needs layer's `pickable` (npc-needs.js describe(): visible, active, not
// carried, not placed, not destroyed) is its own runtime field. It never reads a scenario
// lock's flag, and the scenario's flag is not the needs field.
test('needs-layer pickable is its own runtime field, untouched by E-NP', () => {
    const needs = read('systems/npc-needs.js');
    const defs = needs.match(/^\s*pickable[:=][^\n]*/gm) || [];
    assert.ok(defs.length > 0, 'npc-needs.js still computes its own pickable');
    assert.ok(defs.some((l) => /sp\.visible !== false && sp\.active !== false && !sp\._npcCarried/.test(l)), 'derived from sprite state');
    for (const line of defs) assert.doesNotMatch(line, /scenarioData|wardedMessage|lockType/, line);
    assert.doesNotMatch(needs, /scenarioData\??\.pickable/);
    assert.doesNotMatch(needs, /wardedLock|wardedMessage/);
});
