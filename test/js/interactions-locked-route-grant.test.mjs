// A locked clue object (topic clues' objectTexts wiring: `clueText: true` and a grant_fact on its own route fact)
// opens its lock first and grants nothing before it is open (ENGINE_FIX_EXTRAS 2, page side); once the lock opens the
// same tap goes on to the grant (review R2, minor 3). Every other locked route object, marked by the server as a route
// object but not a clue object, fires its actions as on main (review R2, major 2). REAL interactions.js over stand-ins,
// and the REAL unlockTarget from unlock-system.js for the unlock.
// Run with: bin/test-js test/js/interactions-locked-route-grant.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'locked-route-grant-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
function dataUrl(src) { return 'data:text/javascript,' + encodeURIComponent(src).replace(/'/g, '%27'); }

const condText = readFileSync(join(js, 'utils/conditional-text.js'), 'utf8')
  .split("'./parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const reqHint = readFileSync(join(js, 'systems/requires-item-hint.js'), 'utf8')
  .split("'../utils/conditional-text.js'").join(`'${dataUrl(condText)}'`);
const stubs = {
  '../utils/constants.js': 'export const INTERACTION_RANGE=0, INTERACTION_RANGE_SQ=0, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
  '../core/rooms.js': 'export const rooms={};',
  '../core/player.js': 'export function facePlayerToward(){}',
  './unlock-system.js': 'export function handleUnlock(s, t){ (globalThis.__unlocked ||= []).push([s, t]); globalThis.__onUnlock?.(s, t); }',
  './doors.js': 'export function handleDoorInteraction(){}',
  './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
  './inventory.js': 'export function addToInventory(s){ (globalThis.__taken ||= []).push(s); return Promise.resolve({ ok: true, reason: "added" }); } export function createItemIdentifier(){return "";}',
  './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
  './apply-actions.js': 'export function applyActions(actions, opts){ (globalThis.__applied ||= []).push({ actions, opts }); }',
  '../utils/conditional-text.js': condText,
  '../utils/flag-lock.js': 'export function isRemoteFlagLock(){return false;} export function remoteFlagLockMessage(){return "";}',
  './npc-reach.js': 'export function npcReachDistSq(){return 0;}',
  './examine.js': 'export function shouldExamine(){return false;} export function startExamine(){return false;}',
  './combat-input.js': 'export function showPastTalkingToast(){}',
  './consumables.js': 'export function shouldConsumeOnInteract(){return false;} export function useConsumable(){}',
  './talk-closed.js': 'export function refuseTalkIfClosed(){return false;} export function talkClosedByScene(){return false;}',
  './interaction-walls.js': 'export function interactionLineClear(){return true;}',
  '../utils/locked-hint.js': 'export function hintToastMs(){ return 6000; }',
  './requires-item-hint.js': reqHint,
  './pc-policy.js': readFileSync(join(js, 'systems/pc-policy.js'), 'utf8'),
  './interaction-reach.js': 'export * from "' + new URL('../../public/break_escape/js/systems/interaction-reach.js', import.meta.url).href + '"; export function reachX(){return 0;} export function reachY(){return 0;} export function reachYSeated(){return 0;} export function aimX(){return 0;} export function aimY(){return 0;} export function aimDiff(p,t,x,y){return {diff:0,x:x,y:y,fromX:p.x,fromY:p.y};} export function npcWalkingAway(){return false;} export function npcGivesWay(){return false;} export function seatOccupant(){return null;} export function objectIdOf(o){return o?.scenarioData?.id ?? o?.objectId ?? null;}',
  './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
  '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
  '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
  './inventory-menu.js': 'export function hasTriggerOnInteract(d){return Array.isArray(d && d.triggerOnInteract);} export function isDroppableInventoryItem(s){ return s?.scenarioData?.droppable === true && (globalThis.window?.inventory?.items || []).includes(s); } export function dropInventoryItem(s){ (globalThis.__dropped ||= []).push(s); } export function inventoryMenuFor(){return null;}',
};
let interactionsSrc = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
for (const [spec, body] of Object.entries(stubs)) {
  const before = interactionsSrc;
  interactionsSrc = interactionsSrc.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
  if (interactionsSrc === before) throw new Error(`import specifier not found to stub: ${spec}`);
}
writeFileSync(join(dir, 'interactions.mjs'), interactionsSrc);
globalThis.window = {};
const { handleObjectInteraction, lockedRouteGrant } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);

// The real unlockTarget (stand-ins as in ops-log-unlock-auto-open.test.mjs)
const b64 = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const unlockStubs = {
  '../utils/constants.js': b64('export const DOOR_ALIGN_OVERLAP = 64;'),
  '../core/rooms.js': b64('export const rooms = {};'),
  './doors.js': b64('export function unlockDoor() {}'),
  './minigame-starters.js': b64('export function startLockpickingMinigame() {} export function startKeySelectionMinigame() {} export function startPinMinigame() {} export function startPasswordMinigame() {} export function startRansomwareDisplayMinigame() {} export function startBackupRecoveryMinigame() {} export function startInfusionPumpMinigame() {}'),
  './ui-sounds.js': b64('export function playUISound() {}'),
  '../utils/locked-hint.js': b64(readFileSync(join(js, 'utils/locked-hint.js'), 'utf8')),
  '../utils/remote-host-text.js': b64(readFileSync(join(js, 'utils/remote-host-text.js'), 'utf8')),
  '../minigames/biometrics/fingerprint-reader-minigame.js': b64('export function startFingerprintReader() {}'),
  '../minigames/ble-scanner/ble-scanner-minigame.js': b64('export function applyBlePairEffects() {}'),
  '../utils/lock-scope-refusal.js': b64(readFileSync(join(js, 'utils/lock-scope-refusal.js'), 'utf8')),
  '../utils/dispense-on-unlock.js': b64('export const wantsDispense = () => false; export const dispenseContents = async () => ({ ok: false }); export const afterContainerUnlock = async () => {};'),
  './lockpick-catch.js': b64('export function catchLockpickInView() { return false; } export function anyKeyMightFitLock() { return true; } export function lockKeyPinsOf() { return undefined; }'),
};
let unlockSrc = readFileSync(join(js, 'systems/unlock-system.js'), 'utf8');
for (const [spec, url] of Object.entries(unlockStubs)) {
  if (!unlockSrc.includes(`'${spec}'`)) throw new Error(`unlock-system import not found to stub: ${spec}`);
  unlockSrc = unlockSrc.split(`'${spec}'`).join(`'${url}'`);
}
const { unlockTarget } = await import(b64(unlockSrc));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));



function setup() {
  globalThis.__unlocked = []; globalThis.__applied = []; globalThis.__taken = []; globalThis.__onUnlock = null;
  globalThis.window = {
    gameState: { globalVariables: {} }, MinigameFramework: { currentMinigame: null }, gameScenario: {},
    player: { x: 0, y: 0 }, inventory: { items: [] }, gameAlert: () => {}, eventDispatcher: { emit: () => {} }
  };
}
const shelf = (extra = {}) => ({ objectId: 'dara_shelf', scenarioData: { id: 'dara_shelf', type: 'bookshelf', name: "Dara's bookshelf",
  takeable: false, locked: true, lockType: 'key', observations: 'Books on sailing.',
  clueText: true, triggerOnInteract: [{ type: 'grant_fact', fact: 'tc_s4_interests_1' }], routeFacts: ['tc_s4_interests_1'], ...extra } });
// As the page receives a route object in a deduction case: routeFacts deleted, the grant in its route form
const shipped = (extra = {}) => shelf({ routeObject: true, routeFacts: undefined, triggerOnInteract: [{ type: 'grant_fact', route: 0 }], ...extra });

test('a locked objectTexts object runs its lock and grants nothing', () => {
  setup();
  const s = shelf();
  handleObjectInteraction(s);
  assert.equal(globalThis.__unlocked.length, 1);
  assert.equal(globalThis.__unlocked[0][0], s);
  assert.deepEqual(globalThis.__applied, []);
});

test('once open, the same tap grants the clue', () => {
  setup();
  handleObjectInteraction(shelf({ locked: false }));
  assert.deepEqual(globalThis.__unlocked, []);
  assert.equal(globalThis.__applied.length, 1);
  assert.deepEqual(globalThis.__applied[0].actions, [{ type: 'grant_fact', fact: 'tc_s4_interests_1' }]);
});

test('a locked object whose trigger is not a grant of its own route fact fires as before', () => {
  setup();
  handleObjectInteraction(shelf({ triggerOnInteract: [{ type: 'set_global', key: 'x', value: true }], routeFacts: [] }));
  assert.deepEqual(globalThis.__unlocked, []);
  assert.equal(globalThis.__applied.length, 1);
  assert.equal(lockedRouteGrant({ locked: true, triggerOnInteract: [{ type: 'grant_fact', fact: 'a' }], routeFacts: ['b'] }), false);
  assert.equal(lockedRouteGrant({ locked: true, triggerOnInteract: [{ type: 'grant_fact', fact: 'a' }] }), false);
  assert.equal(lockedRouteGrant({ clueText: true, locked: true, triggerOnInteract: [{ type: 'grant_fact', fact: 'a' }], routeFacts: ['a'] }), true);
  assert.equal(lockedRouteGrant(null), false);
});

test('major 2: a locked route object the server did not mark as a clue object fires its actions on the tap, as on main', () => {
  for (const s of [shelf({ clueText: undefined }), shipped({ clueText: undefined })]) {
    setup();
    handleObjectInteraction(s);
    assert.deepEqual(globalThis.__unlocked, [], 'its lock is not run first');
    assert.equal(globalThis.__applied.length, 1, 'the actions replace the tap');
    assert.equal(lockedRouteGrant(s.scenarioData), false);
  }
  setup();
  handleObjectInteraction(shipped());
  assert.equal(globalThis.__unlocked.length, 1, 'the marked one, in the shipped form, runs its lock first');
  assert.deepEqual(globalThis.__applied, []);
});

test('minor 3: once the lock opens (the real unlockTarget), the same tap grants the clue, with no second tap', async () => {
  setup();
  globalThis.window.eventDispatcher = { emit: () => {} };
  globalThis.__onUnlock = (sp, type) => unlockTarget(sp, type, null, {}, { method: 'pin' });
  const s = shipped({ lockType: 'pin' });
  handleObjectInteraction(s);
  assert.equal(s.scenarioData.locked, false, 'the lock opened');
  assert.deepEqual(globalThis.__applied, [], 'nothing before it opened');
  await wait(20);
  assert.equal(globalThis.__applied.length, 1, 'the grant followed on its own');
  assert.deepEqual(globalThis.__applied[0].actions, [{ type: 'grant_fact', route: 0 }]);
  assert.equal(globalThis.__unlocked.length, 1, 'and the lock ran once');
});

test('minor 3: the follow-on waits for the lock screen to close, and nothing follows a lock that stays shut', async () => {
  setup();
  globalThis.window.eventDispatcher = { emit: () => {} };
  globalThis.window.MinigameFramework.currentMinigame = { pin: true };
  globalThis.__onUnlock = (sp, type) => unlockTarget(sp, type, null, {}, { method: 'pin' });
  const s = shipped({ lockType: 'pin' });
  handleObjectInteraction(s);
  await wait(60);
  assert.deepEqual(globalThis.__applied, [], 'not while the PIN pad is up');
  globalThis.window.MinigameFramework.currentMinigame = null;
  await wait(200);
  assert.equal(globalThis.__applied.length, 1, 'then the grant');

  setup();
  globalThis.__onUnlock = null; // a wrong PIN: unlockTarget never runs
  const shut = shipped({ lockType: 'pin' });
  handleObjectInteraction(shut);
  await wait(30);
  assert.deepEqual(globalThis.__applied, [], 'a lock that stays shut grants nothing');
});

// A dispatcher with listeners, as eventDispatcher has
function dispatcher() {
  const ls = {};
  return {
    on: (ev, fn) => { (ls[ev] ||= []).push(fn); },
    off: (ev, fn) => { ls[ev] = (ls[ev] || []).filter((f) => f !== fn); },
    emit: (ev, detail) => { for (const fn of [...(ls[ev] || [])]) fn(detail); },
    count: (ev) => (ls[ev] || []).length
  };
}

test('R3 minor 3: a lock screen closed without an unlock drops the follow-on, so a later unlock from elsewhere taps nothing', async () => {
  setup();
  const d = dispatcher();
  globalThis.window.eventDispatcher = d;
  const s = shipped({ lockType: 'pin' });
  handleObjectInteraction(s);
  assert.equal(typeof s._afterUnlockTap, 'function', 'the tap waits for the lock');
  d.emit('minigame_ended', { success: false, closedByPlayer: true });
  assert.equal(s._afterUnlockTap, null, 'the player shut the PIN pad: the follow-on is gone');
  assert.equal(d.count('minigame_ended'), 0, 'and the listener with it');
  unlockTarget(s, 'item', null, {}, { method: 'npc' }); // an NPC opens it later, the player far away
  await wait(30);
  assert.deepEqual(globalThis.__applied, [], 'no tap runs on the later unlock');
});

test('R3 minor 3: a lock screen closed on a success keeps the follow-on for unlockTarget', async () => {
  setup();
  const d = dispatcher();
  globalThis.window.eventDispatcher = d;
  const s = shipped({ lockType: 'pin' });
  handleObjectInteraction(s);
  d.emit('minigame_ended', { success: true });
  assert.equal(d.count('minigame_ended'), 0);
  unlockTarget(s, 'item', null, {}, { method: 'pin' });
  await wait(30);
  assert.equal(globalThis.__applied.length, 1, 'the grant follows the unlock');
});

test('a lock that opens with no lock screen leaves no minigame_ended listener behind', async () => {
  setup();
  const d = dispatcher();
  globalThis.window.eventDispatcher = d;
  globalThis.__onUnlock = (sp, type) => unlockTarget(sp, type, null, {}, { method: 'key' });
  handleObjectInteraction(shipped());
  await wait(30);
  assert.equal(d.count('minigame_ended'), 0, 'dropped as unlockTarget runs the tap');
  assert.equal(globalThis.__applied.length, 1, 'and the grant still follows');
});

const screen = (extra = {}) => ({ objectId: 's', scenarioData: { id: 's', type: 'pc', name: 'Screen', takeable: false,
  locked: true, lockType: 'password', lockFirst: true, triggerOnInteract: [{ type: 'set_global', key: 'x', value: true }], ...extra } });
const opens = (sp, type) => unlockTarget(sp, type, null, {}, { method: 'password' });

test('lockFirst: nothing fires before the unlock, and the opening tap goes on to the actions exactly once', async () => {
  setup();
  globalThis.window.eventDispatcher = dispatcher();
  globalThis.window.MinigameFramework.currentMinigame = { password: true };
  globalThis.__onUnlock = opens;
  const s = screen();
  handleObjectInteraction(s);
  assert.deepEqual(globalThis.__applied, [], 'nothing before it opened');
  globalThis.window.MinigameFramework.currentMinigame = null;
  await wait(250);
  assert.equal(globalThis.__applied.length, 1);
  handleObjectInteraction(s); // later taps, and a reload (served locked: false), go straight there
  assert.equal(globalThis.__unlocked.length, 1);
  assert.equal(globalThis.__applied.length, 2);
});

test('lockFirst: a cancelled prompt fires nothing, then or after a later unlock from elsewhere', async () => {
  setup();
  const d = dispatcher();
  globalThis.window.eventDispatcher = d;
  const s = screen();
  handleObjectInteraction(s);
  d.emit('minigame_ended', { success: false, closedByPlayer: true });
  await wait(30);
  assert.deepEqual(globalThis.__applied, []);
  opens(s, 'item');
  await wait(30);
  assert.deepEqual(globalThis.__applied, []);
});

test('without lockFirst a locked password PC fires its actions on the tap, as on main', () => {
  setup();
  handleObjectInteraction(screen({ lockFirst: undefined }));
  assert.deepEqual(globalThis.__unlocked, []);
  assert.equal(globalThis.__applied.length, 1);
});

test('without lockFirst requiresItem gates the actions of a locked password PC, as on main', () => {
  const kit = () => screen({ lockFirst: undefined, requiresItem: 'keylogger', requiresItemHint: 'Needs kit.' });
  setup();
  handleObjectInteraction(kit());
  assert.deepEqual(globalThis.__unlocked, [], 'no lock screen');
  assert.deepEqual(globalThis.__applied, [], 'no kit, no actions');
  setup();
  globalThis.window.inventory.items = [{ scenarioData: { id: 'k', type: 'keylogger' } }];
  handleObjectInteraction(kit());
  assert.deepEqual(globalThis.__unlocked, []);
  assert.equal(globalThis.__applied.length, 1, 'clipped on while the PC is locked');
});

test('lockFirst on a lock that is not a password lock changes nothing', () => {
  setup();
  handleObjectInteraction(screen({ lockType: 'pin' }));
  assert.deepEqual(globalThis.__unlocked, []);
  assert.equal(globalThis.__applied.length, 1);
});
