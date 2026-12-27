// A notes item with readDisplay "gameDisplay" taken from a container shows in the modal viewer; the
// viewer's close hands back to the container (as the notes reader does) and leaves
// window.pendingContainerReturn unset. REAL interactions.js over stand-ins for its imports.
// Run with: bin/test-js test/js/interactions-gamedisplay-container-return.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'gamedisplay-return-'));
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
  './unlock-system.js': 'export function handleUnlock(s, t){ (globalThis.__unlocked ||= []).push([s, t]); }',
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
const { handleObjectInteraction } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);



function setup() {
  globalThis.__returns = []; globalThis.__closers = [];
  globalThis.window = {
    gameState: { globalVariables: {} }, MinigameFramework: { currentMinigame: null }, gameScenario: {},
    player: { x: 0, y: 0 }, inventory: { items: [] }, gameAlert: () => {}, eventDispatcher: { emit: () => {} },
    addNote: () => ({ read: false }),
    gameDisplay: () => new Promise(res => globalThis.__closers.push(res)),
    containerReturnArm: () => ({ at: 0, room: 'r' }),
    containerReturnBlocked: () => globalThis.__blocked || null,
    returnToContainerAfterNotes: (o) => { globalThis.__returns.push(o); window.pendingContainerReturn = null; },
  };
  globalThis.__blocked = null;
}
const tick = (ms = 150) => new Promise(r => setTimeout(r, ms));
const keys = () => ({ objectId: 'tmp', scenarioData: { id: 'spare_master_keys', type: 'notes', name: 'Spare master key set',
  takeable: true, readable: true, text: 'Spare keys', readDisplay: 'gameDisplay' } });

test('a gameDisplay note taken from a container returns to it when the viewer closes, and the flag is cleared', async () => {
  setup();
  window.pendingContainerReturn = { containerItem: {}, contents: [], itemToTake: keys().scenarioData };
  handleObjectInteraction(keys());
  assert.ok(window.pendingContainerReturn, 'still pending while the viewer is open');
  assert.equal(globalThis.__returns.length, 0);
  globalThis.__closers[0]();
  await tick();
  assert.deepEqual(globalThis.__returns, [{ reopen: true }]);
  assert.equal(window.pendingContainerReturn, null);
});

test('a blocked return (a hit, another room) takes the note, does not reopen, and clears the flag', async () => {
  setup();
  globalThis.__blocked = 'room_changed';
  window.pendingContainerReturn = { containerItem: {}, contents: [], itemToTake: keys().scenarioData };
  handleObjectInteraction(keys());
  globalThis.__closers[0]();
  await tick();
  assert.deepEqual(globalThis.__returns, [{ reopen: false }]);
  assert.equal(window.pendingContainerReturn, null);
});

test('with no container behind it the viewer closes and nothing is returned to', async () => {
  setup();
  handleObjectInteraction(keys());
  globalThis.__closers[0]();
  await tick();
  assert.deepEqual(globalThis.__returns, []);
  assert.equal(window.pendingContainerReturn, undefined);
});

test('a return something else took over is left alone', async () => {
  setup();
  window.pendingContainerReturn = { containerItem: {}, contents: [] };
  handleObjectInteraction(keys());
  const other = { other: true };
  window.pendingContainerReturn = other;
  globalThis.__closers[0]();
  await tick();
  assert.deepEqual(globalThis.__returns, []);
  assert.equal(window.pendingContainerReturn, other);
});

test('a note taken from a container is announced once, by the return, not also on the take', async () => {
  setup();
  const said = [];
  window.announceNoteAdded = (n) => said.push(n);
  window.pendingContainerReturn = { containerItem: {}, contents: [], itemToTake: keys().scenarioData };
  handleObjectInteraction(keys());
  assert.deepEqual(said, [], 'the take leaves the announcement to returnToContainerAfterNotes');
  globalThis.__closers[0]();
  await tick();
  assert.deepEqual(globalThis.__returns, [{ reopen: true }]);
});

test('a gameDisplay note read in the world (no container) is still announced on the read', async () => {
  setup();
  const said = [];
  window.announceNoteAdded = (n) => said.push(n);
  handleObjectInteraction(keys());
  assert.deepEqual(said, ['Spare master key set']);
});
