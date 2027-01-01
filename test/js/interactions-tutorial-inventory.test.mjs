// The tutorial's Inventory step completes on a use of an item in the tray, never on a fixed world
// object (both are takeable: false: tapping the VM terminal used to tick the step off).
// Run with: node test/js/interactions-tutorial-inventory.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const swap = (src, map) => Object.entries(map).reduce((s, [k, v]) => s.split(`'${k}'`).join(`'${dataUrl(v)}'`), src);

const alerts = [];
const emitted = [];
const adminAsked = [];
globalThis.window = {
    gameState: { globalVariables: {} },
    gameScenario: {},
    eventDispatcher: { on() {}, off() {}, emit: (n, d) => emitted.push([n, d]) },
    gameAlert: (...a) => alerts.push(a),
    breakEscapeConfig: { gameId: 7 },
    MinigameFramework: { currentMinigame: null }
};
globalThis.document = { querySelector: () => null };

const applyActionsUrl = dataUrl(swap(read('systems/apply-actions.js'), {
    '../utils/display-dashes.js': 'export const displayDashes = (s) => s;',
    '../utils/author-html.js': 'export const authorHtml = (s) => String(s == null ? "" : s);',
    './global-writer.js': 'export function writeGlobal(k, v) { window.gameState.globalVariables[k] = v; }',
    '../utils/conditional-text.js': 'export function resolveObjectField(obj,key){ return obj ? obj[key] : undefined; }',
    './social-intel.js': 'export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }'
}));
const stubs = {
    '../utils/constants.js': 'export const INTERACTION_RANGE=1e6, INTERACTION_RANGE_SQ=1e12, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
    '../core/rooms.js': 'export const rooms={};',
    '../core/player.js': 'export function facePlayerToward(){}',
    './unlock-system.js': 'export function handleUnlock(){}',
    './doors.js': 'export function handleDoorInteraction(){}',
    './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
    './inventory.js': 'export function addToInventory(){return true;} export function createItemIdentifier(){return "";}',
    './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
    '../utils/conditional-text.js': 'export function resolveObjectField(obj,key){ return obj ? obj[key] : undefined; }',
    '../utils/flag-lock.js': 'export function isRemoteFlagLock(){return false;} export function remoteFlagLockMessage(){return "";}',
    './npc-reach.js': 'export function npcReachDistSq(){return 0;}',
    './examine.js': 'export function shouldExamine(){return false;} export function startExamine(){return false;}',
    './combat-input.js': 'export function showPastTalkingToast(){}',
    './consumables.js': 'export function shouldConsumeOnInteract(){return false;} export function useConsumable(){}',
    './interaction-walls.js': 'export function interactionLineClear(){return true;}',
    '../utils/locked-hint.js': 'export function hintToastMs(){ return 6000; }',
    './requires-item-hint.js': 'export function requiresItemHint(d){ return "Need: " + d.requiresItem; }',
    './interaction-reach.js': 'export function reachX(){return 0;} export function reachYSeated(){return 0;} export function directionAngle(){return 0;} export function pickInteractable(){return null;} export function seatedNpcReachDistSq(){return 0;} export function npcTalkBlocked(){return false;} export function talkWithoutConversation(){return false;} export function npcOnlyBarks(){return false;}',
    './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
    '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
    '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
    './inventory-menu.js': 'export function hasTriggerOnInteract(d){return Array.isArray(d?.triggerOnInteract) && d.triggerOnInteract.length>0;} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}'
};
let src = swap(read('systems/interactions.js'), { ...stubs });
// apply-actions.js and pc-policy.js are the real modules
src = src.split("'./apply-actions.js'").join(`'${applyActionsUrl}'`);
src = src.split("'./pc-policy.js'").join(`'${dataUrl(read('systems/pc-policy.js'))}'`);
const { handleObjectInteraction } = await import(dataUrl(src));

const quiet = async (fn) => {
    const l = console.log, w = console.warn, e = console.error; console.log = console.warn = console.error = () => {};
    try { return await fn(); } finally { console.log = l; console.warn = w; console.error = e; }
};

const uses = (sprite, items) => {
    let n = 0;
    window.inventory = { items };
    window.getTutorialManager = () => ({ notifyPlayerClickedInventoryItem: () => { n++; } });
    quiet(async () => handleObjectInteraction(sprite));
    return n;
};
const fixed = () => ({ objectId: 'o1', x: 0, y: 0, scenarioData: { id: 'o1', type: 'pc', name: 'Terminal', takeable: false } });

test('an item in the tray counts for the Inventory step', () => {
    const item = fixed();
    assert.equal(uses(item, [item]), 1);
});

test('a fixed object in the room does not', () => {
    assert.equal(uses(fixed(), [fixed()]), 0);
    assert.equal(uses(fixed(), []), 0);
});
