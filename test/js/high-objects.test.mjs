// High objects (systems/high-objects.js, scenario field `high`): reachable only standing on a chair.
// The pure decision, the gate at the top of handleObjectInteraction (no event, no text, no lock from the
// floor; works standing; sitting is not enough), the default and custom line, and the touch stand-up hook.
// Run with: node test/js/high-objects.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'high-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');

function dataUrl(src) { return 'data:text/javascript,' + encodeURIComponent(src).replace(/'/g, '%27'); }

// ---------------------------------------------------------------------------
// interactions.js with ALL its static imports stubbed (data: URLs, so nothing is
// resolved relative to the temp file). applyActions records every call so the test
// can see onProceed/onDecline and the re-entrant normal interaction (triggerOnInteract).
// ---------------------------------------------------------------------------
const stubs = {
  '../utils/constants.js': 'export const INTERACTION_RANGE=0, INTERACTION_RANGE_SQ=0, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
  '../core/rooms.js': 'export const rooms={};',
  '../core/player.js': 'export function facePlayerToward(){}',
  './unlock-system.js': 'export function handleUnlock(){}',
  './doors.js': 'export function handleDoorInteraction(){}',
  './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
  './inventory.js': 'export function addToInventory(){return true;} export function createItemIdentifier(){return "";}',
  './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
  './apply-actions.js': 'export function applyActions(actions, opts){ (globalThis.__applied ||= []).push({ actions, opts }); }',
  '../utils/conditional-text.js': 'export function resolveObjectField(obj,key){ return obj ? obj[key] : undefined; }',
  '../utils/flag-lock.js': 'export function isRemoteFlagLock(){return false;} export function remoteFlagLockMessage(){return "";}',
  './npc-reach.js': 'export function npcReachDistSq(){return 0;}',
  './examine.js': 'export function shouldExamine(){return false;} export function startExamine(){return false;}',
  './combat-input.js': 'export function showPastTalkingToast(){}',
  './consumables.js': 'export function shouldConsumeOnInteract(){return false;} export function useConsumable(){}',
  './talk-closed.js': 'export function refuseTalkIfClosed(){return false;} export function talkClosedByScene(){return false;}',
  './interaction-walls.js': 'export function interactionLineClear(){return true;}',
  '../utils/locked-hint.js': 'export function hintToastMs(){ return 6000; }',
  './requires-item-hint.js': 'export function requiresItemHint(data){ return (data && data.requiresItemHint) || ""; }',
  './pc-policy.js': readFileSync(join(js, 'systems/pc-policy.js'), 'utf8'),
  './interaction-reach.js': 'export * from "' + new URL('../../public/break_escape/js/systems/interaction-reach.js', import.meta.url).href + '"; export function reachX(){return 0;} export function reachY(){return 0;} export function reachYSeated(){return 0;} export function aimX(){return 0;} export function aimY(){return 0;} export function aimDiff(p,t,x,y){return {diff:0,x:x,y:y,fromX:p.x,fromY:p.y};} export function npcWalkingAway(){return false;} export function npcGivesWay(){return false;} export function seatOccupant(){return null;} export function objectIdOf(o){return o?.scenarioData?.id ?? o?.objectId ?? null;}',
  './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
  '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
  '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
  './inventory-menu.js': 'export function hasTriggerOnInteract(d){return Array.isArray(d && d.triggerOnInteract);} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}',
};
let interactionsSrc = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
// utils/read-action.js is on some branches only until #762 lands; it imports nothing, so the real one will do.
if (interactionsSrc.includes("'../utils/read-action.js'")) stubs['../utils/read-action.js'] = readFileSync(join(js, 'utils/read-action.js'), 'utf8');
for (const [spec, body] of Object.entries(stubs)) {
  const before = interactionsSrc;
  interactionsSrc = interactionsSrc.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
  if (interactionsSrc === before) throw new Error(`import specifier not found to stub: ${spec}`);
}
writeFileSync(join(dir, 'interactions.mjs'), interactionsSrc);

// interactions.js assigns window.* at import time, so window must exist first.
globalThis.window = {};
const { handleObjectInteraction } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);

const hi = await import(pathToFileURL(join(js, 'systems/high-objects.js')).href);
const { DEFAULT_HIGH_TEXT, isHigh, highTextOf, standingOnChair, blocksHighObject, gateHighObject, roomHasHigh } = hi;
const realHighObjects = window.highObjects;

const seatingAt = (pose, mounting = false) => ({ currentPose: () => pose, isMounting: () => mounting });
const note = (extra = {}) => ({ objectId: 'n', scenarioData: { id: 'n', type: 'notes', name: 'Pinned note', high: true, readable: true, text: 'SECRET', triggerOnInteract: [{ type: 'set_global', key: 'read' }], ...extra } });

function setupWindow({ pose = null, mounting = false, items = [] } = {}) {
  globalThis.__applied = [];
  const alerts = [], events = [];
  globalThis.window = {
    gameState: { globalVariables: {} },
    MinigameFramework: { currentMinigame: null },
    seating: { ...seatingAt(pose, mounting), trySit: () => false },
    inventory: { items },
    gameAlert: (...a) => alerts.push(a),
    eventDispatcher: { emit: (name, data) => events.push({ name, data }) },
  };
  window.highObjects = { gate: (s) => gateHighObject(s, window) };
  return { alerts, events };
}

test('pure: isHigh only for high === true', () => {
  assert.equal(isHigh({ high: true }), true);
  assert.equal(isHigh({ high: 'true' }), false);
  assert.equal(isHigh({}), false);
  assert.equal(isHigh(null), false);
});

test('pure: default and custom text', () => {
  assert.equal(highTextOf({ high: true }), DEFAULT_HIGH_TEXT);
  assert.equal(highTextOf({ high: true, highText: '   ' }), DEFAULT_HIGH_TEXT);
  assert.equal(highTextOf({ high: true, highText: 'Up on the ledge.' }), 'Up on the ledge.');
  assert.doesNotMatch(DEFAULT_HIGH_TEXT, /chair/i, 'the default line never names the answer');
});

test('pure: standing only counts once the player is on the seat, not sitting or mounting', () => {
  assert.equal(standingOnChair(seatingAt('stand')), true);
  assert.equal(standingOnChair(seatingAt('sit')), false);
  assert.equal(standingOnChair(seatingAt('stand', true)), false);
  assert.equal(standingOnChair(seatingAt(null)), false);
  assert.equal(standingOnChair(undefined), false);
});

test('pure: blocksHighObject', () => {
  assert.equal(blocksHighObject(note(), { standing: false }), true);
  assert.equal(blocksHighObject(note(), { standing: true }), false);
  assert.equal(blocksHighObject(note(), { standing: false, held: true }), false, 'a held item is never high');
  assert.equal(blocksHighObject(note({ high: false }), { standing: false }), false);
  assert.equal(blocksHighObject({ _isNPC: true, scenarioData: { high: true } }, {}), false);
  assert.equal(blocksHighObject(null, {}), false);
});

test('pure: roomHasHigh reads the loaded room: a map of id to sprite', () => {
  const sp = (data, extra = {}) => ({ scenarioData: data, ...extra });
  const rooms = {
    a: { objects: { x: sp({}), y: sp({ high: true }) } },
    b: { objects: { z: sp({ contents: [{ high: true }] }), gone: sp({ high: true }, { active: false }) } },
    d: {}
  };
  assert.equal(roomHasHigh('a', rooms), true);
  for (const id of ['b', 'c', 'd']) assert.equal(roomHasHigh(id, rooms), false, id);
  assert.equal(roomHasHigh('a', null), false);
});

test('window.highObjects.roomHasHigh works when the client scenario has no objects, as in a live game', () => {
  const before = { rooms: window.rooms, gameScenario: window.gameScenario };
  window.gameScenario = { rooms: { a: { type: 'room_office', connections: {} } } };
  window.rooms = { a: { objects: { y: { scenarioData: { high: true } } } } };
  assert.equal(realHighObjects.roomHasHigh('a'), true);
  Object.assign(window, before);
});

test('module installs window.highObjects', () => {
  assert.equal(typeof realHighObjects?.gate, 'function');
  assert.equal(typeof realHighObjects?.roomHasHigh, 'function');
});

test('gate in handleObjectInteraction: from the floor, the default line and nothing else', () => {
  const { alerts, events } = setupWindow({ pose: null });
  handleObjectInteraction(note());
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0][0], DEFAULT_HIGH_TEXT);
  assert.equal(events.length, 0, 'no object_interacted from the floor');
  assert.equal(globalThis.__applied.length, 0, 'no triggerOnInteract');
});

test('gate: the custom highText is shown', () => {
  const { alerts } = setupWindow({ pose: null });
  handleObjectInteraction(note({ highText: 'The case sits on a ledge well above your head.' }));
  assert.equal(alerts[0][0], 'The case sits on a ledge well above your head.');
});

test('gate: sitting on a chair is not enough', () => {
  const { alerts, events } = setupWindow({ pose: 'sit' });
  handleObjectInteraction(note());
  assert.equal(alerts.length, 1);
  assert.equal(events.length, 0);
});

test('gate: still mounting the chair is not enough', () => {
  const { events } = setupWindow({ pose: 'stand', mounting: true });
  handleObjectInteraction(note());
  assert.equal(events.length, 0);
});

test('gate: standing on a chair, the object works (event and its actions run)', () => {
  const { alerts, events } = setupWindow({ pose: 'stand' });
  handleObjectInteraction(note());
  assert.ok(!alerts.some(a => a[0] === DEFAULT_HIGH_TEXT), 'no out-of-reach line');
  assert.equal(events.filter(e => e.name === 'object_interacted').length, 1);
  assert.equal(globalThis.__applied.filter(a => a.opts?.source === 'object_interact').length, 1);
});

test('gate: a held copy of a high item is used from the floor', () => {
  const held = note();
  const { events } = setupWindow({ pose: null, items: [held] });
  handleObjectInteraction(held);
  assert.equal(events.filter(e => e.name === 'object_interacted').length, 1);
});

test('gate sits before the warning, the use pose and the event in handleObjectInteraction', () => {
  const src = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
  const fn = src.slice(src.indexOf('export function handleObjectInteraction('));
  const at = (s) => { const i = fn.indexOf(s); assert.ok(i > 0, s); return i; };
  const gate = at('window.highObjects?.gate?.(sprite)');
  assert.ok(at('window.firstEntry?.blocksSprite?.(sprite)') < gate);
  assert.ok(gate < at('maybeInteractionWarning(sprite)'));
  assert.ok(gate < at('playerPoses?.use?.(sprite)'));
  assert.ok(gate < at("emit('object_interacted'"));
});

test('touch: a tap on your own seat stands you on it in a room with a high object (seating.js)', () => {
  const src = readFileSync(join(js, 'systems/seating.js'), 'utf8');
  const trySit = src.slice(src.indexOf('export function trySit('), src.indexOf('export function tapStandsOnChair('));
  assert.match(trySit, /if \(state\?\.chair === chair\) \{\s*[^]*?if \(tapStandsOnChair\(\)\) return onJumpKey\(\);\s*standUp\(\);/);
  const fn = src.slice(src.indexOf('export function tapStandsOnChair('));
  assert.match(fn.slice(0, 300), /state\.pose === 'sit'/);
  assert.match(fn.slice(0, 300), /highObjects\?\.roomHasHigh/);
  assert.match(readFileSync(join(js, 'main.js'), 'utf8'), /import '\.\/systems\/high-objects\.js';/);
});
