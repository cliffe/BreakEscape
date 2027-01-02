// A fixed `workstation` object opens the Crypto Workstation unless it names another screen:
// biometric_breach's Fingerprint Analysis Station (opensScreen "biometrics") opens the
// fingerprint samples panel.
// Run with: node test/js/workstation-opens-screen.test.mjs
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
    '../utils/read-action.js': 'export function firePendingRead(){} export function interactionWarningKey(){ return ""; } export function recordWifiCardSeen(){}',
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
// A data: URL can't resolve a relative import. Any named import not stubbed above gets no-op
// functions, so a new import in interactions.js doesn't break this test.
src = src.replace(/import\s*\{([^}]*)\}\s*from\s*'\.{1,2}\/[^']+'/g, (_, names) => {
    const stub = names.replace(/\/\/.*$/gm, '').split(',').map((n) => n.trim().split(/\s+as\s+/)[0])
        .filter(Boolean).map((n) => `export function ${n}(){}`).join(' ');
    return `import {${names}} from '${dataUrl(stub)}'`;
});
const { handleObjectInteraction } = await import(dataUrl(src));

const opened = [];
window.openCryptoWorkstation = () => opened.push('crypto');
window.startBiometricsMinigame = (s) => opened.push(['biometrics', s.objectId]);
window.getTutorialManager = () => null;
window.inventory = { items: [] };

const press = (extra) => {
    opened.length = 0;
    const l = console.log; console.log = () => {};
    try {
        handleObjectInteraction({ objectId: 'o1', x: 0, y: 0, scenarioData: { type: 'workstation', name: 'Station', takeable: false, ...extra } });
    } finally { console.log = l; }
    return opened;
};

test('a fixed station with opensScreen "biometrics" opens the fingerprint panel', () => {
    assert.deepEqual(press({ opensScreen: 'biometrics' }), [['biometrics', 'o1']]);
});

test('without opensScreen it still opens the Crypto Workstation', () => {
    assert.deepEqual(press({}), ['crypto']);
});
