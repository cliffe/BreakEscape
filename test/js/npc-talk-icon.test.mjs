// The talk icon shows only when a talk would succeed (plan npc-talk-reach, part 2): real interactions.js,
// interaction-reach.js and npc-reach.js; the rest of interactions.js's imports are stubbed.
// Run: bin/test-js test/js/npc-talk-icon.test.mjs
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

const attacks = [];
const toasts = [];
globalThis.__rooms = {};
globalThis.__toasts = toasts;
globalThis.window = {
    gameState: { globalVariables: {} }, gameScenario: {}, eventDispatcher: { on() {}, off() {}, emit() {} },
    gameAlert() {}, breakEscapeConfig: { gameId: 7 }, MinigameFramework: { currentMinigame: null },
    playerCombat: { attack: (p) => attacks.push(p) }
};
globalThis.document = { querySelector: () => null };
globalThis.performance = globalThis.performance || { now: () => Date.now() };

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
let src = swap(read('systems/interactions.js'), { ...stubs });
const mod = await import(dataUrl(src));
mod.setGameInstance?.({ cameras: { main: { scrollX: 0, scrollY: 0, width: 800, height: 600 } } });

const icon = () => { const i = { visible: false, destroyed: false, setVisible(v) { i.visible = v; }, setPosition() {}, setDepth() {}, setOrigin() {}, setScale() {}, destroy() { i.destroyed = true; } }; return i; };
const npcSprite = (id, x, y) => ({ npcId: id, _isNPC: true, active: true, visible: true, x, y, depth: 5, isHighlighted: false,
    clearTint() {}, setTint() {}, scene: { add: { image: () => icon() } } });
function world({ hostile = [], ko = [], out = [] } = {}) {
    const sprite = npcSprite('gwen', 100, 100);
    globalThis.__rooms.r1 = { objects: {}, npcSprites: [sprite], doorSprites: [] };
    window.player = { x: 100, y: 120, body: { center: { x: 100, y: 151 }, halfHeight: 5 } };   // 20 px: in reach
    window.npcHostileSystem = { isNPCHostile: (id) => hostile.includes(id), isNPCKO: (id) => ko.includes(id) };
    window.npcBehaviorManager = { isWalkingOut: (id) => out.includes(id) };
    return sprite;
}
const tick = () => mod.checkObjectInteractions.call({});

test('talk icon: shows over a calm person in reach', () => {
    const s = world(); tick();
    assert.equal(s.isHighlighted, true);
    assert.equal(s.interactionIndicator.visible, true);
    assert.equal(s.talkIconVisible, true);
});

test('talk icon: none while she is walking out (fails on main: the icon promised a talk that did nothing)', () => {
    const s = world({ out: ['gwen'] }); tick();
    assert.equal(s.isHighlighted, true, 'the highlight is unchanged');
    assert.equal(s.interactionIndicator.visible, false);
    assert.equal(s.talkIconVisible, false);
});

test('talk icon: none for a hostile person (pinned, passes on main), and none for a KO\'d hostile one', () => {
    const h = world({ hostile: ['gwen'] }); tick();
    assert.equal(h.interactionIndicator.visible, false);
    const k = world({ hostile: ['gwen'], ko: ['gwen'] }); tick();
    assert.equal(k.interactionIndicator.visible, false, 'a KO\'d hostile person keeps the hostile flag, so no icon');
});

test('talk icon: the icon goes when she turns hostile in range, and the highlight is not cleared', () => {
    let cleared = 0;
    const s = world(); s.clearTint = () => { cleared++; };
    tick();
    assert.equal(s.interactionIndicator.visible, true);
    window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false };
    tick();
    assert.equal(s.interactionIndicator.visible, false);
    assert.equal(s.isHighlighted, true);
    assert.equal(cleared, 0, 'no clearTint on that path');
});

test('tryInteractWithNPC: a person walking out in reach is refused: false, no talk, no punch (fails on main, which returns true)', () => {
    const s = world({ out: ['gwen'] });
    attacks.length = 0;
    assert.equal(mod.tryInteractWithNPC(s), false);
    assert.equal(attacks.length, 0);
});

test('tryInteractWithNPC: a tap or E on a hostile person in reach is handled with the toast and does not punch', () => {
    const s = world({ hostile: ['gwen'] });
    attacks.length = 0; toasts.length = 0;
    assert.equal(mod.tryInteractWithNPC(s), true);
    assert.equal(attacks.length, 0, 'no punch from a tap');
    assert.deepEqual(toasts, ['gwen']);
});

test('handleObjectInteraction: E on a hostile person shows the toast, no punch, no talk', () => {
    const s = world({ hostile: ['gwen'] });
    attacks.length = 0; toasts.length = 0;
    mod.handleObjectInteraction(s);
    assert.equal(attacks.length, 0);
    assert.deepEqual(toasts, ['gwen']);
});

test('tryInteractWithNPC: a hostile person who is also walking out still gets the toast, no punch (m2)', () => {
    const s = world({ hostile: ['gwen'], out: ['gwen'] });
    attacks.length = 0; toasts.length = 0;
    assert.equal(mod.tryInteractWithNPC(s), true);
    assert.equal(attacks.length, 0);
    assert.deepEqual(toasts, ['gwen']);
});

test('tryInteractWithNPC: out of reach is false, as before', () => {
    const s = world(); window.player.y = 300; window.player.body.center.y = 331;
    assert.equal(mod.tryInteractWithNPC(s), false);
});
