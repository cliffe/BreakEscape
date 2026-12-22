// A double tap on an object whose object_interacted mapping opens a scripted call (the m10
// server_hall release console): the second tap, inside the call's start delay, is the same tap.
// It used to emit again (a second copy of the call queued, reopening when the first closed) and
// to open the object's examine view in front of the starting call.
// Run with: node test/js/console-double-tap.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { inventoryMenuUrl } from './fixtures/inventory-menu-url.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

// Copy examine.js and its imports into a temp dir, so it loads in isolation.
const dir = mkdtempSync(join(tmpdir(), 'examine-'));
writeFileSync(join(dir, 'forced-minigame-guard.mjs'), readFileSync(join(js, 'systems/forced-minigame-guard.js'), 'utf8'));
writeFileSync(join(dir, 'notice-style.mjs'), readFileSync(join(js, 'systems/notice-style.js'), 'utf8'));
writeFileSync(join(dir, 'examine.mjs'), readFileSync(join(js, 'systems/examine.js'), 'utf8')
    .replace("'./forced-minigame-guard.js'", "'./forced-minigame-guard.mjs'")
    .replace("'./notice-style.js'", "'./notice-style.mjs'"));
const examineUrl = pathToFileURL(join(dir, 'examine.mjs')).href;
const { examineDisplaySize, examineScale, roomDisplayScale, shouldExamine, startExamine, examineImageSource } = await import(examineUrl);

// Load interactions.js with its imports stubbed, recording what each path does.
const calls = [];
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const record = (name) => `export function ${name}(...a) { globalThis.__calls.push(['${name}', a[0]?.scenarioData?.id ?? a[0]]); return Promise.resolve({ ok: true }); }`;
globalThis.__calls = calls;
const stubs = {
    '../utils/constants.js': dataUrl('export const INTERACTION_RANGE = 64, INTERACTION_RANGE_SQ = 4096, INTERACTION_CHECK_INTERVAL = 100, DOOR_INTERACTION_RANGE_SQ = 4096; export const overlayDepth = (d) => d; export const overheadLift = () => 0;'),
    '../core/rooms.js': dataUrl('export const rooms = {};'),
    '../core/player.js': dataUrl('export function facePlayerToward() {}'),
    './unlock-system.js': dataUrl(record('handleUnlock')),
    './doors.js': dataUrl('export function handleDoorInteraction() {}'),
    './biometrics.js': dataUrl('export function collectFingerprint() { return null; } export function handleBiometricScan() {}'),
    './inventory.js': dataUrl(record('addToInventory') + ' export function createItemIdentifier(d) { return d?.id; }'),
    './ui-sounds.js': dataUrl('export function playUISound() {} export function playGameSound() {}'),
    './apply-actions.js': dataUrl("export function applyActions(a) { globalThis.__calls.push(['applyActions', a?.length]); }"),
    '../utils/conditional-text.js': dataUrl(readFileSync(join(js, 'utils/conditional-text.js'), 'utf8')),
    '../utils/flag-lock.js': dataUrl(readFileSync(join(js, 'utils/flag-lock.js'), 'utf8')),
    // the real hint resolver and the real duration rule (the requiresItem refusal test below)
    './requires-item-hint.js': dataUrl(readFileSync(join(js, 'systems/requires-item-hint.js'), 'utf8')
        .replace("'../utils/conditional-text.js'", `'${dataUrl(readFileSync(join(js, 'utils/conditional-text.js'), 'utf8'))}'`)),
    './pc-policy.js': dataUrl(readFileSync(join(js, 'systems/pc-policy.js'), 'utf8')),
    '../utils/locked-hint.js': dataUrl(readFileSync(join(js, 'utils/locked-hint.js'), 'utf8')),
    './npc-reach.js': dataUrl('export function npcReachDistSq() { return 0; }'),
    './examine.js': examineUrl,
    './combat-input.js': dataUrl(readFileSync(join(js, 'systems/combat-input.js'), 'utf8')),
    './consumables.js': dataUrl(readFileSync(join(js, 'systems/consumables.js'), 'utf8')),
    './interaction-walls.js': dataUrl(readFileSync(join(js, 'systems/interaction-walls.js'), 'utf8')),
    './interaction-reach.js': dataUrl(readFileSync(join(js, 'systems/interaction-reach.js'), 'utf8')),
    // the starter registry: none of these cases opens a registered minigame
    './minigame-registry.js': dataUrl('export const hasMinigameStarter = () => false; export const startRegisteredMinigame = () => false;'),
    // the real inventory click menu and drop test (the chain's first two branches use them)
    './inventory-menu.js': inventoryMenuUrl,
    // the real dash display and escape (the read-in-place display below)
    '../utils/display-dashes.js': dataUrl(readFileSync(join(js, 'utils/display-dashes.js'), 'utf8')),
    '../utils/escape-html.js': dataUrl(readFileSync(join(js, 'utils/escape-html.js'), 'utf8'))
};

const started = [];
const displays = [];
const alerts = [];
const framework = {
    registeredScenes: { examine: class {}, notes: class {}, 'phone-chat': class {}, 'text-file': class {} },
    currentMinigame: null,
    startMinigame(type, _c, params) { started.push([type, params]); }
};
globalThis.window = {
    MinigameFramework: framework,
    inventory: { items: [] },
    player: { x: 0, y: 0, direction: 'down' },
    gameState: { globalVariables: {} },
    gameAlert: (...a) => { calls.push(['gameAlert', a[2]]); alerts.push(a); },
    gameDisplay: (msg, title, opts) => { calls.push(['gameDisplay', title]); displays.push([msg, title, opts]); },
    addNote: () => true,
    startNotesMinigame: (s) => calls.push(['notes', s.scenarioData?.id]),
    lockRef: () => null,
    // a scripted call as npc-manager.js keeps it: _scriptedCall is set the moment a mapping queues one
    // (inside its start delay), and scriptedConversationActive() is true until it is cleared
    npcManager: {
        _scriptedCall: null,
        getNPC: () => ({}),
        scriptedConversationActive() { return !!this._scriptedCall; }
    },
    eventDispatcher: {
        emits: [],
        emit(name, data) {
            this.emits.push([name, data.objectId]);
            // the console mapping: opens a phone-chat call (cooldown 0, so every emit does)
            if (name === 'object_interacted' && data.objectId === 'console') window.npcManager._scriptedCall = { npcId: 'c', minigame: null };
            // a console whose call waits behind another (the ringer has the slot): npc-manager queues it,
            // or drops a repeat as a duplicate, and counts either in _scriptedCallTaken
            if (name === 'object_interacted' && data.objectId === 'queued_console') window.npcManager._scriptedCallTaken = (window.npcManager._scriptedCallTaken || 0) + 1;
        }
    }
};

let src = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) src = src.split(`'${spec}'`).join(`'${url}'`);
const { handleObjectInteraction, examineHeldItem, examineTextFor, inventoryMenuFor } = await import(dataUrl(src));

function reset() { calls.length = 0; started.length = 0; alerts.length = 0; framework.currentMinigame = null; window.inventory.items = []; }
const roomSprite = (data) => ({ name: data.type, objectId: data.id, x: 0, y: 8, scenarioData: data,
    texture: { key: data.type }, frame: { name: '__BASE', cutWidth: 32, cutHeight: 24 } });

const consoleData = { type: 'desk', id: 'console', name: 'Release console', takeable: false, observations: 'A locked-down release console.' };
const emitCount = () => window.eventDispatcher.emits.length;
const examines = () => started.filter(s => s[0] === 'examine').length;

test('a second tap in the call start delay neither emits again nor opens examine', () => {
    reset();
    window.eventDispatcher.emits.length = 0;
    window.npcManager._scriptedCall = null;
    const sprite = roomSprite(consoleData);
    handleObjectInteraction(sprite);
    assert.equal(emitCount(), 1);
    assert.equal(examines(), 0, 'the call this click started has the screen');
    handleObjectInteraction(sprite);
    assert.equal(emitCount(), 1, 'the repeat tap must not queue a second call');
    assert.equal(examines(), 0, 'and must not put an examine view in front of the call');
});

test('once the call has ended, a tap emits again', () => {
    reset();
    window.eventDispatcher.emits.length = 0;
    window.npcManager._scriptedCall = null;
    const sprite = roomSprite(consoleData);
    handleObjectInteraction(sprite);
    window.npcManager._scriptedCall = null; // the call closed
    handleObjectInteraction(sprite);
    assert.equal(emitCount(), 2);
});

test('a tap on another object while a call is starting still runs as before', () => {
    reset();
    window.eventDispatcher.emits.length = 0;
    window.npcManager._scriptedCall = null;
    handleObjectInteraction(roomSprite(consoleData));
    handleObjectInteraction(roomSprite({ type: 'workstation', id: 'other', name: 'Other', takeable: false, observations: 'Dusty.' }));
    assert.equal(emitCount(), 2);
});

// #441 R1 m2: the call waits behind another, so it is not "starting": both taps used to open examine
test('a tap whose call is queued behind another (or dropped as a repeat) opens no examine view', () => {
    reset();
    window.eventDispatcher.emits.length = 0;
    window.npcManager._scriptedCall = null;
    const sprite = roomSprite({ ...consoleData, id: 'queued_console' });
    handleObjectInteraction(sprite);
    handleObjectInteraction(sprite);
    assert.equal(emitCount(), 2, 'each tap still emits; npc-manager drops the repeat');
    assert.equal(examines(), 0, 'no examine view in front of the call to come');
});

test('a tap on an object with no call mapping still opens its examine view', () => {
    reset();
    window.npcManager._scriptedCall = null;
    handleObjectInteraction(roomSprite({ type: 'desk', id: 'plain_desk', name: 'Desk', takeable: false, observations: 'Dusty.' }));
    assert.equal(examines(), 1);
});
