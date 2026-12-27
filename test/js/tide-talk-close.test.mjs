// Tide events slice 1 (T5 plan section 9): a scene closes talk (systems/talk-closed.js, scenario `talkClosed`).
// Pure talkClosedByScene / phoneTalkClosed cases, then the real tap gate in interactions.js (npc-talk-icon harness):
// closed -> one bark, no minigame, no talk icon; a second tap inside 3 s says nothing; untilGlobal set -> talk opens;
// a hostile person still gets the past-talking toast.
// Run: node test/js/tide-talk-close.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const swap = (src, map) => Object.entries(map).reduce((s, [k, v]) => s.split(`'${k}'`).join(`'${dataUrl(v)}'`), src);

const barks = [];
const started = [];
const toasts = [];
globalThis.__rooms = {};
globalThis.__toasts = toasts;
globalThis.window = {
    gameState: { globalVariables: {} }, gameScenario: {}, eventDispatcher: { on() {}, off() {}, emit() {} },
    gameAlert() {}, breakEscapeConfig: { gameId: 7 },
    MinigameFramework: { currentMinigame: null, startMinigame: (name, _c, params) => started.push({ name, params }) },
    barkSystem: { showBark: (b) => barks.push(b) },
    npcManager: { getNPC: (id) => ({ id, displayName: 'Gwen', npcType: 'person', storyPath: 'x.json', currentKnot: 'start' }) },
    playerCombat: { attack() {} }
};
globalThis.document = { querySelector: () => null };
globalThis.performance = globalThis.performance || { now: () => Date.now() };

// The same module instance the data-URL interactions.js resolves to (phaser-alive-resolve-hook.mjs)
const tc = await import(pathToFileURL(join(js, 'systems/talk-closed.js')).href);

const stubs = {
    './apply-actions.js': 'export function applyActions(){}',
    './pc-policy.js': 'export function plantRefusal(){return null;}',
    '../utils/constants.js': 'export const INTERACTION_RANGE=32, INTERACTION_RANGE_SQ=1024, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(d){return d;} export function overheadLift(){return 0;}',
    '../core/rooms.js': 'export const rooms=globalThis.__rooms;',
    '../core/player.js': 'export function facePlayerToward(){}',
    './unlock-system.js': 'export function handleUnlock(){}',
    './doors.js': 'export function handleDoorInteraction(){}',
    './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
    './inventory.js': 'export function addToInventory(){return true;} export function createItemIdentifier(){return "";}',
    './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
    '../utils/conditional-text.js': 'export function resolveObjectField(obj,key){ return obj ? obj[key] : undefined; } export function routeInfoOf(){ return ""; }',
    '../utils/flag-lock.js': 'export function isRemoteFlagLock(){return false;} export function remoteFlagLockMessage(){return "";}',
    './npc-reach.js': read('systems/npc-reach.js'),
    './examine.js': 'export function shouldExamine(){return false;} export function startExamine(){return false;}',
    './combat-input.js': 'export function showPastTalkingToast(id){ globalThis.__toasts.push(id); }',
    './consumables.js': 'export function shouldConsumeOnInteract(){return false;} export function useConsumable(){}',
    './interaction-walls.js': 'export function interactionLineClear(){return true;}',
    '../utils/locked-hint.js': 'export function hintToastMs(){ return 6000; }',
    './requires-item-hint.js': 'export function requiresItemHint(d){ return "Need: " + d.requiresItem; }',
    './interaction-reach.js': read('systems/interaction-reach.js'),
    './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
    '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
    '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
    './inventory-menu.js': 'export function hasTriggerOnInteract(d){return Array.isArray(d?.triggerOnInteract) && d.triggerOnInteract.length>0;} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}'
};
const mod = await import(dataUrl(swap(read('systems/interactions.js'), stubs)));
mod.setGameInstance?.({ cameras: { main: { scrollX: 0, scrollY: 0, width: 800, height: 600 } } });

const LINE = 'Not now. That thing is in the building.';
const SCENARIO = { talkClosed: { whenGlobal: 'deep_in', untilGlobal: 'deep_clear', line: LINE, phoneMembers: ['ann_phone'] } };

test('talkClosedByScene: closed only while whenGlobal is true and untilGlobal is not', () => {
    assert.equal(tc.talkClosedByScene(SCENARIO, {}), false);
    assert.equal(tc.talkClosedByScene(SCENARIO, { deep_in: true }), true);
    assert.equal(tc.talkClosedByScene(SCENARIO, { deep_in: true, deep_clear: true }), false);
    assert.equal(tc.talkClosedByScene(SCENARIO, { deep_in: 'true' }), false, 'only a real true closes');
    assert.equal(tc.talkClosedByScene({}, { deep_in: true }), false, 'no block: never closed');
    assert.equal(tc.talkClosedByScene({ talkClosed: { line: LINE } }, { deep_in: true }), false, 'no whenGlobal: unusable');
    assert.equal(tc.talkClosedByScene({ talkClosed: { whenGlobal: 'deep_in' } }, { deep_in: true }), true, 'untilGlobal is optional');
    assert.equal(tc.talkClosedByScene(SCENARIO, null), false);
});

test('phoneTalkClosed: only listed contacts, only while closed', () => {
    assert.equal(tc.phoneTalkClosed('ann_phone', SCENARIO, { deep_in: true }), true);
    assert.equal(tc.phoneTalkClosed('handler', SCENARIO, { deep_in: true }), false, 'an unlisted contact stays open');
    assert.equal(tc.phoneTalkClosed('ann_phone', SCENARIO, { deep_in: true, deep_clear: true }), false);
    assert.equal(tc.phoneTalkClosed('ann_phone', { talkClosed: { whenGlobal: 'deep_in' } }, { deep_in: true }), false, 'no list: no phone refusal');
    assert.equal(tc.talkClosedLine(SCENARIO), LINE);
    assert.equal(tc.talkClosedLine({}), '');
});

const icon = () => { const i = { visible: false, setVisible(v) { i.visible = v; }, setPosition() {}, setDepth() {}, setOrigin() {}, setScale() {}, destroy() {} }; return i; };
function world({ hostile = [], globals = {} } = {}) {
    const sprite = { npcId: 'gwen', _isNPC: true, active: true, visible: true, x: 100, y: 100, depth: 5, isHighlighted: false,
        clearTint() {}, setTint() {}, scene: { add: { image: () => icon() } } };
    globalThis.__rooms.r1 = { objects: {}, npcSprites: [sprite], doorSprites: [] };
    window.player = { x: 100, y: 120, body: { center: { x: 100, y: 151 }, halfHeight: 5 } };
    window.npcHostileSystem = { isNPCHostile: (id) => hostile.includes(id), isNPCKO: () => false };
    window.npcBehaviorManager = { isWalkingOut: () => false };
    window.gameScenario = SCENARIO;
    window.gameState.globalVariables = globals;
    barks.length = 0; started.length = 0; toasts.length = 0;
    return sprite;
}

test('tap while closed: one bark with the line, no talk, no talk icon', () => {
    tc._resetTalkClosed();
    const s = world({ globals: { deep_in: true } });
    mod.handleObjectInteraction(s);
    assert.equal(barks.length, 1);
    assert.equal(barks[0].message, LINE);
    assert.equal(barks[0].npcId, 'gwen');
    assert.equal(started.length, 0, 'no minigame opens');
    mod.checkObjectInteractions.call({});
    assert.equal(s.interactionIndicator.visible, false, 'no talk icon while closed');
});

test('a second tap inside 3 s says nothing more and still opens nothing', () => {
    tc._resetTalkClosed();
    const s = world({ globals: { deep_in: true } });
    mod.handleObjectInteraction(s);
    mod.handleObjectInteraction(s);
    assert.equal(barks.length, 1);
    assert.equal(started.length, 0);
    assert.equal(tc.refuseTalkIfClosed('gwen', Date.now() + tc.REFUSAL_GAP_MS + 1), true);
    assert.equal(barks.length, 2, 'after the gap she says it again');
});

test('untilGlobal set: talk opens again and the icon is back', () => {
    tc._resetTalkClosed();
    const s = world({ globals: { deep_in: true, deep_clear: true } });
    mod.handleObjectInteraction(s);
    assert.equal(barks.length, 0);
    assert.equal(started.length, 1);
    assert.equal(started[0].name, 'person-chat');
    mod.checkObjectInteractions.call({});
    assert.equal(s.interactionIndicator.visible, true);
});

test('a hostile person still gets the past-talking toast, not the refusal', () => {
    tc._resetTalkClosed();
    const s = world({ hostile: ['gwen'], globals: { deep_in: true } });
    mod.handleObjectInteraction(s);
    assert.deepEqual(toasts, ['gwen']);
    assert.equal(barks.length, 0);
    assert.equal(started.length, 0);
});
