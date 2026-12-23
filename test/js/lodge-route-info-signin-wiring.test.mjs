// MCI J3 (J2 R2 m1): openLoginSignIn and openRemoteSignInScreen hand a route object's line to the sign-in screen.
// They read window.__routeInfoOf and window.__routeInfoBinderOf (set by conditional-text.js); this stubs both and runs
// the real unlock-system.js functions, then checks the params the password minigame is started with.
// Run with: node test/js/lodge-route-info-signin-wiring.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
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
    './minigame-starters.js': dataUrl('export function startLockpickingMinigame() {} export function startKeySelectionMinigame() {} export function startPinMinigame() {} export function startPasswordMinigame() {} export function startRansomwareDisplayMinigame() {} export function startBackupRecoveryMinigame() {} export function startInfusionPumpMinigame() {}'),
    './ui-sounds.js': dataUrl('export function playUISound() {}'),
    '../utils/locked-hint.js': dataUrl(readFileSync(join(js, 'utils/locked-hint.js'), 'utf8')),
    '../utils/remote-host-text.js': dataUrl(readFileSync(join(js, 'utils/remote-host-text.js'), 'utf8')),
    '../minigames/biometrics/fingerprint-reader-minigame.js': dataUrl('export function startFingerprintReader() {}'),
    '../minigames/ble-scanner/ble-scanner-minigame.js': dataUrl('export function applyBlePairEffects() {}'),
    '../utils/lock-scope-refusal.js': dataUrl(readFileSync(join(js, 'utils/lock-scope-refusal.js'), 'utf8')),
    '../utils/dispense-on-unlock.js': dataUrl('export const wantsDispense = () => false; export const dispenseContents = async () => ({ ok: false }); export const afterContainerUnlock = async () => {};'),
    './lockpick-catch.js': dataUrl('export function catchLockpickInView() { return false; } export function anyKeyMightFitLock() { return true; } export function lockKeyPinsOf() { return undefined; }')
};
let src = readFileSync(join(js, 'systems/unlock-system.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) src = src.split(`'${spec}'`).join(`'${url}'`);
globalThis.window = {};
const { openLoginSignIn } = await import(dataUrl(src));

let started;
const LINE = 'The portal PC. It may show who signed in, and when.';
const binder = () => {};
function reset({ withHelpers = true } = {}) {
    started = [];
    window.breakEscapeConfig = { gameId: 3 };
    window.gameAlert = () => {};
    window.ApiClient = { loginAccounts: async (pcId) => ({ pc_id: pcId, loginAccounts: [] }) };
    window.pcSessions = { screenShown() {}, current: () => null, getSession: () => null, sessionFor: () => null };
    window.MinigameFramework = { mainGameScene: {}, startMinigame: (type, c, params) => started.push([type, params]) };
    delete window.__routeInfoOf;
    delete window.__routeInfoBinderOf;
    if (withHelpers) {
        window.__routeInfoOf = (data) => (data.routeObject === true ? LINE : '');
        window.__routeInfoBinderOf = (data) => (data.routeObject === true ? binder : null);
    }
}
const pc = (extra = {}) => ({ scenarioData: { id: 'lodge_portal_pc', type: 'pc', name: 'Portal PC', locked: true, lockType: 'login', ...extra } });

test('the local sign-in screen starts with the route line and the live-update binder', async () => {
    reset();
    await openLoginSignIn(pc({ routeObject: true }));
    assert.equal(started.length, 1);
    assert.equal(started[0][0], 'password');
    assert.equal(started[0][1].routeInfo, LINE);
    assert.equal(started[0][1].routeInfoBind, binder);
});

test('an ordinary PC gets no route line and no binder', async () => {
    reset();
    await openLoginSignIn(pc());
    assert.equal(started[0][1].routeInfo, '');
    assert.equal(started[0][1].routeInfoBind, null);
});

test('the sign-in screen still opens when conditional-text.js never set the helpers', async () => {
    reset({ withHelpers: false });
    await openLoginSignIn(pc({ routeObject: true }));
    assert.equal(started[0][1].routeInfo, '');
    assert.equal(started[0][1].routeInfoBind, null);
});

test('the remote sign-in screen carries the route line and binder as well', async () => {
    reset();
    await openLoginSignIn(pc({ routeObject: true, remote: { footholdId: 'f1' }, host: 'portal', name: 'Portal PC' }));
    const call = started.find(([t]) => t === 'password');
    assert.ok(call, 'the remote screen started the password minigame');
    assert.equal(call[1].routeInfo, LINE);
    assert.equal(call[1].routeInfoBind, binder);
    // Only the remote screen sets these: the local one fetches accounts and carries tiles
    assert.equal(call[1].signIn.pcName, 'Portal PC (portal)');
    assert.equal(call[1].signIn.picker, false);
    assert.deepEqual(call[1].signIn.tiles, []);
});

test('the sign-in screen reached from another desktop (K4 fromPcId) carries the route line and binder too', async () => {
    reset();
    await openLoginSignIn(pc({ routeObject: true, remote: { fromPcId: 'lodge_front_pc' }, host: 'portal', name: 'Portal PC' }));
    const call = started.find(([t]) => t === 'password');
    assert.ok(call, 'the remote screen started the password minigame');
    assert.equal(call[1].routeInfo, LINE);
    assert.equal(call[1].routeInfoBind, binder);
    assert.equal(call[1].signIn.picker, false);
});
