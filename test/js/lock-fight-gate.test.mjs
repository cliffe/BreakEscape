// Lock panels refuse to start in a fight (lock combat plan, sections 2 to 6). fightRefusesLock
// (player-damage-interrupt.js) decides; refuseForFight and handleUnlock (unlock-system.js) act on it:
// a refused tap opens no panel, sends no request and emits no door_unlock_attempt.
// Run with: node test/js/lock-fight-gate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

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
const dir = mkdtempSync(join(tmpdir(), 'lock-fight-gate-'));
writeFileSync(join(dir, 'player-damage-interrupt.mjs'), read('systems/player-damage-interrupt.js'));
const pdi = await import(pathToFileURL(join(dir, 'player-damage-interrupt.mjs')).href);
const { fightRefusesLock, closeMinigameOnDamage, resetCombatState, resetLockFightState, LOCK_FIGHT_HIT_MS, COMBAT_CHASE_CAP_MS } = pdi;
assert.equal(window.fightRefusesLock, fightRefusesLock, 'registered on window for unlock-system.js');

// Every panel start and every request is recorded here
globalThis.__calls = [];
const rec = (name) => `(...a) => { globalThis.__calls.push(${JSON.stringify(name)}); }`;
const rawUnlock = read('systems/unlock-system.js');
const unlockSrc = stubAll(rawUnlock, {
    // utils/read-action.js is on some branches only until #762 lands; it imports nothing, so the real one will do.
    ...(rawUnlock.includes("'../utils/read-action.js'") && { '../utils/read-action.js': dataUrl(read('utils/read-action.js')) }),
    '../utils/constants.js': dataUrl('export const DOOR_ALIGN_OVERLAP = 64;'),
    '../core/rooms.js': dataUrl('export const rooms = {};'),
    './doors.js': dataUrl('export function unlockDoor() {}'),
    './minigame-starters.js': dataUrl(`export const startLockpickingMinigame = ${rec('pick')};
        export const startKeySelectionMinigame = ${rec('keys')};
        export const startPinMinigame = ${rec('pin')}; export const startPasswordMinigame = ${rec('password')};
        export const startRansomwareDisplayMinigame = ${rec('ransomware')};
        export const startBackupRecoveryMinigame = ${rec('backup')}; export const startInfusionPumpMinigame = ${rec('pump')};`),
    './ui-sounds.js': dataUrl('export function playUISound() {}'),
    '../utils/locked-hint.js': dataUrl(read('utils/locked-hint.js')),
    '../utils/remote-host-text.js': dataUrl(read('utils/remote-host-text.js')),
    '../minigames/biometrics/fingerprint-reader-minigame.js': dataUrl(`export const startFingerprintReader = ${rec('fingerprint')};`),
    '../minigames/ble-scanner/ble-scanner-minigame.js': dataUrl('export function applyBlePairEffects() {}'),
    '../utils/lock-scope-refusal.js': dataUrl(`export async function unlockWithRouteRoomRetry() { globalThis.__calls.push('request'); return { success: false }; }
        export const SECOND_STEP_CANCELLED = 'second_step_cancelled'; export function lockScopeRefusalLine() { return null; } export function lockScopeRefusal() { return null; }`),
    '../utils/dispense-on-unlock.js': dataUrl('export const afterContainerUnlock = async () => {};'),
    './lockpick-catch.js': dataUrl(`export function catchLockpickInView() { globalThis.__calls.push('watcher'); return false; }
        export function anyKeyMightFitLock() { return true; } export function lockKeyPinsOf() { return null; }`)
});
const unlock = await import(dataUrl(unlockSrc));
const { handleUnlock, refuseForFight, resetLockFightToast, LOCK_FIGHT_LINE, LOCK_FIGHT_TOAST_GAP_MS } = unlock;
globalThis.startCryptexMinigame = (...a) => { globalThis.__calls.push('cryptex'); };
globalThis.startCombinationMinigame = (...a) => { globalThis.__calls.push('combination'); };

// --- The fight world -------------------------------------------------------------------------
// npcs: id -> { x, y, room, hostile, ko, immune, wakeHeld, dormant, hidden }
function world(npcs = {}, { playerRoom = 'hall', player = { x: 0, y: 0 } } = {}) {
    const behaviors = new Map();
    for (const [id, n] of Object.entries(npcs)) {
        behaviors.set(id, { npcId: id, roomId: n.room ?? playerRoom, currentState: n.state ?? 'idle', sprite: { x: n.x ?? 0, y: n.y ?? 0 } });
    }
    const n = (id) => npcs[id] || {};
    window.npcHostileSystem = {
        isNPCHostile: (id) => n(id).hostile !== false && id in npcs,
        isNPCKO: (id) => n(id).ko === true,
        isNPCKOImmune: (id) => n(id).immune === true,
        isNPCWakeHeld: (id) => n(id).wakeHeld === true,
        getState: () => ({ attackRange: 40 })
    };
    window.npcBehaviorManager = { behaviors };
    window.npcManager = { isHiddenByMapping: (id) => n(id).hidden === true, getNPC: () => null };
    window.roomDormancy = { isNpcDormant: (id) => n(id).dormant === true };
    window.currentPlayerRoom = playerRoom;
    window.player = player;
    return npcs;
}
const hit = (id, at) => closeMinigameOnDamage(5, { attackerId: id, perfNow: at, now: Date.now(), framework: null, notify: () => {} });
function fresh() {
    resetCombatState();
    resetLockFightState();
    resetLockFightToast();
    world({});
}

// --- The decision (section 2) ----------------------------------------------------------------
test('refused: a hostile in range of the player', () => {
    fresh();
    world({ g: { x: 20 } });
    assert.equal(fightRefusesLock({ now: 1e6 }), true);
});

test('refused: hit under 4 s ago by an attacker still up, now out of range', () => {
    fresh();
    world({ g: { x: 500 } });
    hit('g', 2e6);
    assert.equal(fightRefusesLock({ now: 2e6 + LOCK_FIGHT_HIT_MS - 1 }), true);
});

test('allowed: a chaser out of range with no hit', () => {
    fresh();
    world({ g: { x: 300, state: 'chase' } });
    assert.equal(fightRefusesLock({ now: 3e6 }), false);
});

test('allowed: the hit is over 4 s old', () => {
    fresh();
    world({ g: { x: 500 } });
    hit('g', 4e6);
    assert.equal(fightRefusesLock({ now: 4e6 + LOCK_FIGHT_HIT_MS }), false);
});

test('allowed: the attacker has since been knocked out', () => {
    fresh();
    const npcs = world({ g: { x: 500 } });
    hit('g', 5e6);
    assert.equal(fightRefusesLock({ now: 5e6 + 100 }), true);
    npcs.g.ko = true;
    assert.equal(fightRefusesLock({ now: 5e6 + 200 }), false, 'clears at once');
});

test('one of two attackers knocked out, the other still up: refused', () => {
    fresh();
    world({ a: { x: 500, ko: true }, b: { x: 600 } });
    hit('a', 6e6);
    hit('b', 6e6 + 10);
    assert.equal(fightRefusesLock({ now: 6e6 + 100 }), true);
});

test('a hit with no attacker named never refuses', () => {
    fresh();
    world({ g: { x: 500 } });
    closeMinigameOnDamage(5, { perfNow: 7e6, framework: null, notify: () => {} });
    assert.equal(fightRefusesLock({ now: 7e6 + 100 }), false);
});

for (const [label, flags] of [
    ['koImmune', { immune: true }], ['dormant', { dormant: true }], ['wake-held', { wakeHeld: true }],
    ['hidden', { hidden: true }], ['KO\'d', { ko: true }], ['in another room', { room: 'office' }],
    ['not hostile', { hostile: false }]
]) {
    test(`allowed: a ${label} NPC in range`, () => {
        fresh();
        world({ g: { x: 20, ...flags } });
        assert.equal(fightRefusesLock({ now: 8e6 }), false);
    });
}

test('allowed: a koImmune NPC as the last hitter', () => {
    fresh();
    world({ g: { x: 500, immune: true } });
    hit('g', 9e6);
    assert.equal(fightRefusesLock({ now: 9e6 + 100 }), false);
});

test('20 s cap: a hostile in range that never lands a hit stops refusing, calls spaced over 1.5 s', () => {
    fresh();
    world({ g: { x: 20 } });
    const t0 = 1e8; // far from every hit stamped above, so no hit lifts the cap
    let t = t0;
    for (; t - t0 < COMBAT_CHASE_CAP_MS; t += 1600) assert.equal(fightRefusesLock({ now: t }), true, `at +${t - t0}`);
    assert.equal(fightRefusesLock({ now: t }), false, 'cleared after the cap');
});

// --- refuseForFight (section 2) ------------------------------------------------------------
test('refuseForFight: toast once per 2 s, onOpenSettled called, opt-outs honoured', () => {
    fresh();
    world({ g: { x: 20 } });
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    let settled = 0;
    const door = { doorProperties: { locked: true }, onOpenSettled: () => { settled++; } };
    assert.equal(refuseForFight(door, 'door'), true);
    assert.equal(refuseForFight(door, 'door'), true);
    assert.equal(settled, 2);
    assert.equal(alerts.length, 1, 'throttled');
    assert.equal(alerts[0][0], LOCK_FIGHT_LINE);
    assert.equal(alerts[0][1], 'info');
    assert.equal(alerts[0][4]?.immediate, true, 'does not wait behind the fight hint');
    assert.equal(LOCK_FIGHT_TOAST_GAP_MS, 2000);
    resetLockFightToast();
    refuseForFight(door, 'door');
    assert.equal(alerts.length, 2, 'shows again once the gap has passed');

    assert.equal(refuseForFight({ doorProperties: { locked: true, combatOpen: true } }, 'door'), false, 'combatOpen door');
    assert.equal(refuseForFight({ scenarioData: { locked: true, combatOpen: true } }, 'item'), false, 'combatOpen object');
    assert.equal(refuseForFight({ scenarioData: { locked: true, combatOpen: 'true' } }, 'item'), true, 'only exactly true opts out');
    window.gameScenario = { disableAttacks: true };
    assert.equal(refuseForFight(door, 'door'), false, 'disableAttacks');
    window.gameScenario = {};
});

test('doors.js copies combatOpen from the room the door leads into, only when exactly true', () => {
    assert.match(read('systems/doors.js'), /combatOpen: connectedRoomData\?\.combatOpen === true,/);
});

// --- handleUnlock rows (section 3) -----------------------------------------------------------
const inv = {
    key: { scenarioData: { type: 'key', name: 'k', keyPins: [1, 2, 3, 4] } },
    pick: { scenarioData: { type: 'lockpick' } },
    keycard: { scenarioData: { type: 'keycard', name: 'Badge', card_id: 'c1' } },
    otherCard: { scenarioData: { type: 'keycard', name: 'Other', card_id: 'c9' } },
    cloner: (saved = []) => ({ scenarioData: { type: 'rfid_cloner', saved_cards: saved } }),
    bt: { scenarioData: { type: 'bluetooth_scanner' } },
    ble: { scenarioData: { type: 'ble_scanner' } }
};
const door = (props) => ({ layer: null, doorProperties: { locked: true, roomId: 'hall', connectedRoom: 'vault', direction: 'north', ...props } });
const obj = (data) => ({ layer: null, scenarioData: { locked: true, id: 'box', ...data } });

function tap(lockable, type, items, { fight = true } = {}) {
    fresh();
    world(fight ? { g: { x: 20 } } : {});
    globalThis.__calls.length = 0;
    const events = [];
    const alerts = [];
    let settled = 0;
    lockable.onOpenSettled = () => { settled++; };
    window.inventory = { items };
    window.gameAlert = (...a) => alerts.push(a);
    window.eventDispatcher = { emit: (name, data) => events.push(name) };
    window.lockRef = (d) => d?.name || null;
    window.ApiClient = {};
    window.breakEscapeConfig = { gameId: 1 };
    window.gameScenario = {};
    window.gameState = { globalVariables: {}, bluetoothDevices: [{ mac: 'AA', name: 'Tag', signalStrength: -40 }] };
    window.objectivesManager = { completeTask: (id) => globalThis.__calls.push('task:' + id) };
    window.npcConversationStateManager = null;
    window.startBleScannerMinigame = (...a) => { globalThis.__calls.push('ble'); };
    window.startRFIDMinigame = (...a) => { globalThis.__calls.push('rfid'); };
    handleUnlock(lockable, type);
    return { calls: [...globalThis.__calls], events, alerts, settled };
}
const flush = () => new Promise(r => setTimeout(r, 0));

const rows = [
    ['key choice', () => door({ lockType: 'key' }), 'door', [inv.key], 'keys'],
    ['lockpicking', () => door({ lockType: 'key' }), 'door', [inv.pick], 'pick'],
    ['cryptex', () => door({ lockType: 'cryptex' }), 'door', [], 'cryptex'],
    ['combination', () => door({ lockType: 'combination' }), 'door', [], 'combination'],
    ['PIN', () => door({ lockType: 'pin' }), 'door', [], 'pin'],
    ['password', () => door({ lockType: 'password' }), 'door', [], 'password'],
    ['ransomware screen', () => door({ lockType: 'ransomware_display' }), 'door', [], 'ransomware'],
    ['infusion pump', () => door({ lockType: 'infusion_pump' }), 'door', [], 'pump'],
    ['backup recovery', () => door({ lockType: 'backup_recovery' }), 'door', [], 'backup'],
    ['BLE', () => door({ lockType: 'ble' }), 'door', [inv.ble], 'ble'],
    ['RFID copier with a saved copy', () => door({ lockType: 'rfid', requires: 'c1' }), 'door', [inv.cloner([{ card_id: 'c1' }])], 'rfid'],
    ['RFID copier to read a card', () => door({ lockType: 'rfid', requires: 'c1' }), 'door', [inv.cloner(), inv.otherCard], 'rfid'],
    ['RFID copier at an access list', () => door({ lockType: 'rfid', access: { roles: ['staff'] } }), 'door', [inv.cloner([{ card_id: 'c5' }])], 'rfid']
];

for (const [label, make, type, items, panel] of rows) {
    test(`${label}: refused in a fight (no panel, no request, no attempt event)`, async () => {
        const r = tap(make(), type, items);
        await flush();
        assert.deepEqual(globalThis.__calls, [], 'nothing started or sent');
        assert.deepEqual(r.events, [], 'no door_unlock_attempt, no door_unlock_failed');
        assert.equal(r.alerts.length, 1);
        assert.equal(r.alerts[0][0], LOCK_FIGHT_LINE);
        assert.equal(r.settled, 1, 'onOpenSettled');
    });
    test(`${label}: allowed out of a fight, attempt emitted exactly once`, () => {
        const r = tap(make(), type, items, { fight: false });
        assert.ok(r.calls.includes(panel), `${panel} started: ${r.calls}`);
        assert.equal(r.events.filter(e => e === 'door_unlock_attempt').length, 1);
    });
}

test('lockpicking refused before the watcher test (no "caught picking" check)', () => {
    const r = tap(door({ lockType: 'key' }), 'door', [inv.pick]);
    assert.ok(!r.calls.includes('watcher'));
});

test('a locked object refuses too', () => {
    const r = tap(obj({ lockType: 'pin' }), 'item', []);
    assert.deepEqual(r.calls, []);
    assert.equal(r.alerts[0][0], LOCK_FIGHT_LINE);
});

test('combatOpen on a door and on an object: the panel opens in a fight', () => {
    assert.ok(tap(door({ lockType: 'pin', combatOpen: true }), 'door', []).calls.includes('pin'));
    assert.ok(tap(obj({ lockType: 'pin', combatOpen: true }), 'item', []).calls.includes('pin'));
});

test('ransomware refusal sets no variable and completes no task', () => {
    const lock = door({ lockType: 'ransomware_display' });
    lock.onRead = { setVariable: { saw_note: true } };
    lock.completesTaskOnOpen = 'read_note';
    const r = tap(lock, 'door', []);
    assert.equal(window.gameState.globalVariables.saw_note, undefined);
    assert.deepEqual(r.calls, []);
    const ok = tap(lock, 'door', [], { fight: false });
    assert.equal(window.gameState.globalVariables.saw_note, true);
    assert.ok(ok.calls.includes('task:read_note'));
});

test('not refused with a hostile in range: held keycard, Bluetooth, fingerprint reader', async () => {
    const card = tap(door({ lockType: 'rfid', requires: 'c1' }), 'door', [inv.keycard]);
    await flush();
    assert.deepEqual(globalThis.__calls, ['request'], 'the swipe is sent');
    assert.equal(card.events.filter(e => e === 'door_unlock_attempt').length, 1);

    const bt = tap(door({ lockType: 'bluetooth', requires: 'AA' }), 'door', [inv.bt]);
    await flush();
    assert.deepEqual(globalThis.__calls, ['request']);
    assert.equal(bt.events.filter(e => e === 'door_unlock_attempt').length, 1);

    const fp = tap(door({ lockType: 'biometric' }), 'door', []);
    assert.deepEqual(fp.calls, ['fingerprint']);
    assert.equal(fp.events.filter(e => e === 'door_unlock_attempt').length, 1);
    assert.ok(!fp.alerts.some(a => a[0] === LOCK_FIGHT_LINE));
});

test('access-list request with held cards is sent in a fight; only the copier after it is refused', async () => {
    const r = tap(door({ lockType: 'rfid', access: { roles: ['staff'] } }), 'door', [inv.keycard, inv.cloner([{ card_id: 'c5' }])]);
    await flush(); await flush(); await flush();
    assert.ok(globalThis.__calls.includes('request'), 'the held cards went to the server');
    assert.ok(!globalThis.__calls.includes('rfid'), 'no copier');
    assert.equal(r.events.filter(e => e === 'door_unlock_attempt').length, 1);
    assert.ok(r.alerts.some(x => x[0] === LOCK_FIGHT_LINE), 'the fight line is shown');
    assert.ok(r.alerts.some(x => x[0] !== LOCK_FIGHT_LINE), 'and so is the refusal of the badges');
    assert.equal(r.events.filter(e => e === 'door_unlock_failed').length, 1);
});

test('a refusal with no panel (no key, no pick) still emits the attempt once, then door_unlock_failed', () => {
    const r = tap(door({ lockType: 'key' }), 'door', []);
    assert.deepEqual(r.events.slice(0, 2), ['door_unlock_attempt', 'door_unlock_failed']);
    assert.equal(r.events.filter(e => e === 'door_unlock_attempt').length, 1);
});

test('disableAttacks: the panel opens with a hostile in range', () => {
    fresh();
    world({ g: { x: 20 } });
    globalThis.__calls.length = 0;
    window.gameScenario = { disableAttacks: true };
    window.inventory = { items: [] };
    window.eventDispatcher = { emit() {} };
    handleUnlock(door({ lockType: 'pin' }), 'door');
    assert.deepEqual(globalThis.__calls, ['pin']);
    window.gameScenario = {};
});
