// Server trust S8 (review R3 m2): a gated note whose gate is already met when its holder is knocked
// out. The room copy was served without its text (textWithheld); the KO sync answer carries
// koReleasedFields for the released ids, room-state-sync merges them into the held entry, and the
// copy that lands in the world reads as a note on pickup (the Notepad gets it, no reload).
// Real modules: room-state-sync.js (updateNpcState) and interactions.js (handleObjectInteraction).
// Run with: node --test test/js/npc-ko-released-fields.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = async (fn) => {
    const saved = [console.log, console.warn, console.error];
    console.log = console.warn = console.error = () => {};
    try { return await fn(); } finally { [console.log, console.warn, console.error] = saved; }
};

globalThis.window = {};
const sync = await import(dataUrl(read('systems/room-state-sync.js')));

// interactions.js with everything it imports stubbed, as the reach tests do
const dir = mkdtempSync(join(tmpdir(), 'ko-released-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const stubs = {
    '../utils/constants.js': 'export const INTERACTION_RANGE=32, INTERACTION_RANGE_SQ=1024, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
    '../core/rooms.js': 'export const rooms = {};',
    '../core/player.js': 'export function facePlayerToward(){}',
    './unlock-system.js': 'export function handleUnlock(){}',
    './doors.js': 'export function handleDoorInteraction(){}',
    './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
    './inventory.js': 'export function addToInventory(s){ (globalThis.__picked ||= []).push(s.scenarioData.id); return true; } export function createItemIdentifier(){return "";}',
    './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
    './apply-actions.js': 'export function applyActions(){}',
    '../utils/conditional-text.js': 'export function resolveObjectField(obj,key){ return obj ? obj[key] : undefined; }',
    '../utils/flag-lock.js': 'export function isRemoteFlagLock(){return false;} export function remoteFlagLockMessage(){return "";}',
    './npc-reach.js': 'export function npcReachDistSq(p, s, d){return d;}',
    './examine.js': 'export function shouldExamine(){return false;} export function startExamine(){return false;}',
    './combat-input.js': 'export function showPastTalkingToast(){}',
    './consumables.js': 'export function shouldConsumeOnInteract(){return false;} export function useConsumable(){}',
    './talk-closed.js': 'export function refuseTalkIfClosed(){return false;} export function talkClosedByScene(){return false;}',
    './interaction-walls.js': 'export function interactionLineClear(){return true;}',
    '../utils/locked-hint.js': 'export function hintToastMs(){ return 6000; }',
    './requires-item-hint.js': 'export function requiresItemHint(){ return ""; }',
    './pc-policy.js': read('systems/pc-policy.js'),
    './interaction-reach.js': read('systems/interaction-reach.js'),
    './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
    '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
    '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
    './inventory-menu.js': 'export function hasTriggerOnInteract(){return false;} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}',
};
let src = read('systems/interactions.js');
for (const [spec, body] of Object.entries(stubs)) {
    const before = src;
    src = src.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
    if (src === before) throw new Error(`import specifier not found to stub: ${spec}`);
}
writeFileSync(join(dir, 'interactions.mjs'), src);
const { handleObjectInteraction } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);

const withheld = () => ({ type: 'notes', id: 'ko_note', name: 'Colin note', takeable: true, readable: true, giveRequires: true, textWithheld: true });

async function koSync(npc, answer) {
    window.breakEscapeConfig = { gameId: 7 };
    globalThis.document = { querySelector: () => null };
    window.npcManager = { getNPC: () => npc };
    globalThis.fetch = async () => ({ status: 200, json: async () => ({ success: true, ...answer }) });
    await quiet(async () => { assert.equal(await sync.updateNpcState('office', npc.id, { isKO: true }), true); });
}

function pickUp(data) {
    globalThis.__picked = [];
    const notes = [];
    window.addNote = (title, text) => { notes.push({ title, text }); return { read: false }; };
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit() {} };
    window.player = { x: 0, y: 0 };
    window.gameAlert = () => {};
    window.announceNoteAdded = () => {};
    const sprite = { name: data.name, objectId: data.id, x: 0, y: 0, scenarioData: data, setTint() {}, clearTint() {} };
    quietSync(() => handleObjectInteraction(sprite));
    return { notes, picked: globalThis.__picked };
}
function quietSync(fn) {
    const saved = [console.log, console.warn, console.error];
    console.log = console.warn = console.error = () => {};
    try { return fn(); } finally { [console.log, console.warn, console.error] = saved; }
}

test('the KO answer\'s released fields are merged into the held entry and textWithheld is dropped', async () => {
    const npc = { id: 'colin', itemsHeld: [withheld(), { id: 'other', type: 'notes', giveRequires: true, textWithheld: true }] };
    await koSync(npc, { koReleased: ['ko_note'], koReleasedFields: { ko_note: { text: 'The code is 4417' }, other: { text: 'not released' } } });
    assert.deepEqual(npc.koDropPending, ['ko_note']);
    assert.equal(npc.itemsHeld[0].text, 'The code is 4417');
    assert.equal(npc.itemsHeld[0].textWithheld, undefined);
    assert.equal(npc.itemsHeld[1].text, undefined, 'an id the answer did not release is left withheld');
    assert.equal(npc.itemsHeld[1].textWithheld, true);
});

test('the note that lands in the world after that KO reads to the Notepad on pickup, without a reload', async () => {
    const npc = { id: 'colin', itemsHeld: [withheld()] };
    await koSync(npc, { koReleased: ['ko_note'], koReleasedFields: { ko_note: { text: 'The code is 4417' } } });
    const dropped = { ...npc.itemsHeld[0], takeable: true }; // droppedItemData spreads the held entry
    const { notes, picked } = pickUp(dropped);
    assert.deepEqual(notes, [{ title: 'Colin note', text: 'The code is 4417' }]);
    assert.deepEqual(picked, ['ko_note']);
});

test('without the released fields the same pickup shows nothing (the gap this closes)', async () => {
    const { notes } = pickUp({ ...withheld(), takeable: true });
    assert.deepEqual(notes, []);
});

test('an answer with no koReleasedFields leaves the entry as it was', async () => {
    const npc = { id: 'colin', itemsHeld: [withheld()] };
    await koSync(npc, { koReleased: ['ko_note'] });
    assert.equal(npc.itemsHeld[0].textWithheld, true);
});
