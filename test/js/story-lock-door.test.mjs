// lockType "story" (SK1): a door the story keeps shut. A tap, E, or a tap with a lockpick, PIN
// cracker, RFID cloner, keys or any other tool in the bag shows the door's lockedHint and
// nothing else: no minigame starts, no unlock request is sent, nothing is used up.
// unlock-system.js is imported for real, with its browser-only imports stubbed.
// Run with: node test/js/story-lock-door.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const starter = (name) => `export function ${name}() { globalThis.__log.push(['minigame', '${name}']); }`;
const stubs = {
    '../utils/constants.js': dataUrl('export const DOOR_ALIGN_OVERLAP = 64;'),
    '../core/rooms.js': dataUrl('export const rooms = {};'),
    './doors.js': dataUrl('export function unlockDoor() { globalThis.__log.push(["unlockDoor"]); }'),
    './minigame-starters.js': dataUrl(['startLockpickingMinigame', 'startKeySelectionMinigame', 'startPinMinigame',
        'startPasswordMinigame', 'startRansomwareDisplayMinigame', 'startBackupRecoveryMinigame',
        'startInfusionPumpMinigame'].map(starter).join('\n')),
    './ui-sounds.js': dataUrl('export function playUISound() {}'),
    '../utils/locked-hint.js': dataUrl(readFileSync(join(js, 'utils/locked-hint.js'), 'utf8')),
    '../utils/remote-host-text.js': dataUrl(readFileSync(join(js, 'utils/remote-host-text.js'), 'utf8')),
    '../minigames/biometrics/fingerprint-reader-minigame.js': dataUrl(starter('startFingerprintReader')),
    '../minigames/ble-scanner/ble-scanner-minigame.js': dataUrl('export function applyBlePairEffects() {}'),
    '../utils/lock-scope-refusal.js': dataUrl(readFileSync(join(js, 'utils/lock-scope-refusal.js'), 'utf8')),
    '../utils/dispense-on-unlock.js': dataUrl('export const wantsDispense = () => false; export const dispenseContents = async () => ({ ok: false }); export const afterContainerUnlock = async () => {};'),
    './lockpick-catch.js': dataUrl('export function catchLockpickInView() { return false; } export function anyKeyMightFitLock() { return true; } export function lockKeyPinsOf() { return undefined; }')
};
let src = readFileSync(join(js, 'systems/unlock-system.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) {
    assert.ok(src.includes(`'${spec}'`), `unlock-system.js imports ${spec}`);
    src = src.split(`'${spec}'`).join(`'${url}'`);
}

globalThis.window = {};
globalThis.__log = [];
const { handleUnlock } = await import(dataUrl(src));

const HINT = 'Mrs Penhallow keeps this door shut until she has heard you out.';
const TOOLS = [
    { type: 'lockpick', name: 'Lock Pick Kit' },
    { type: 'pin-cracker', name: 'PIN Cracker' },
    { type: 'rfid_cloner', name: 'RFID Flipper' },
    { type: 'fingerprint_kit', name: 'Fingerprint Kit' },
    { type: 'bluetooth_scanner', name: 'Bluetooth Scanner' },
    { type: 'key', name: 'Brass key', key_id: 'brass', keyPins: [1, 2, 3, 4] },
    { type: 'keycard', name: 'Staff badge', card_id: 'staff' }
];

function tapDoor(props = {}, inventory = TOOLS) {
    globalThis.__log = [];
    const held = inventory.map((item) => ({ scenarioData: { ...item }, name: item.type }));
    const before = JSON.stringify(held);
    window.DISABLE_LOCKS = false;
    window.breakEscapeConfig = { gameId: 3 };
    window.inventory = { items: held };
    window.gameState = { unlockedRooms: [], globalVariables: {} };
    window.gameAlert = (...a) => globalThis.__log.push(['alert', ...a]);
    window.eventDispatcher = { emit: (name, data) => globalThis.__log.push(['event', name, data]) };
    const api = (...a) => { globalThis.__log.push(['api', ...a]); return Promise.resolve({ success: false }); };
    window.ApiClient = { unlock: api, post: api, request: api };
    window.APIClient = window.ApiClient;
    globalThis.fetch = (...a) => { globalThis.__log.push(['fetch', ...a]); return Promise.resolve({ ok: false, json: async () => ({}) }); };
    window.startMinigame = (...a) => globalThis.__log.push(['minigame', ...a]);
    window.MinigameFramework = { startMinigame: (...a) => globalThis.__log.push(['minigame', ...a]) };
    const door = { doorProperties: { roomId: 'hall', connectedRoom: 'vault', direction: 'north', locked: true,
                                     lockType: 'story', ...props } };
    handleUnlock(door, 'door');
    return { log: globalThis.__log, unchanged: JSON.stringify(held) === before };
}

const kinds = (log) => log.map((e) => e[0]);

test('a story door with every tool held shows only its lockedHint', async () => {
    const { log, unchanged } = tapDoor({ lockedHint: HINT });
    await new Promise((r) => setTimeout(r, 20)); // any async starter or request would land by now
    const alerts = log.filter((e) => e[0] === 'alert');
    assert.equal(alerts.length, 1, JSON.stringify(log));
    assert.equal(alerts[0][1], HINT, 'the hint and nothing else');
    assert.ok(!kinds(log).includes('minigame'), 'no minigame opens');
    assert.ok(!kinds(log).includes('api') && !kinds(log).includes('fetch'), 'no unlock request is sent');
    assert.ok(!kinds(log).includes('unlockDoor'), 'the door does not open');
    assert.ok(unchanged, 'nothing in the bag is used or changed');
});

test('a story door with an empty bag says the same', () => {
    const { log } = tapDoor({ lockedHint: HINT }, []);
    assert.deepEqual(log.filter((e) => e[0] === 'alert').map((e) => e[1]), [HINT]);
    assert.ok(!kinds(log).includes('minigame'));
});

test('the refusal tells the NPC event system, as other refusals do', () => {
    const { log } = tapDoor({ lockedHint: HINT });
    const names = log.filter((e) => e[0] === 'event').map((e) => e[1]);
    assert.ok(names.includes('door_unlock_attempt'), names.join());
    assert.ok(names.includes('door_unlock_failed'), names.join());
    assert.ok(names.includes('door_unlock_failed:vault'), names.join());
});

test('the toast never names the lock type, a tool or a code', () => {
    for (const props of [{ lockedHint: HINT }, {}]) {
        const { log } = tapDoor(props);
        const text = log.filter((e) => e[0] === 'alert').map((e) => `${e[1]} ${e[3]}`).join(' ');
        assert.doesNotMatch(text, /story|requires|key|pick|pin|password|code|card/i, text);
    }
});

test('a story door with no lockedHint still shows one plain line and no minigame', () => {
    const { log } = tapDoor({});
    const alerts = log.filter((e) => e[0] === 'alert');
    assert.equal(alerts.length, 1);
    assert.ok(alerts[0][1].length > 0);
    assert.ok(!kinds(log).includes('minigame'));
});

test('a story door the server has opened is not refused (it verifies with the server)', async () => {
    const { log } = tapDoor({ locked: false, lockedHint: HINT });
    await new Promise((r) => setTimeout(r, 20));
    assert.ok(!log.some((e) => e[0] === 'alert' && e[1] === HINT), 'no refusal on an open door');
});
