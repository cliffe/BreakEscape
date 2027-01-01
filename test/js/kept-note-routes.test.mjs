/**
 * Slice 8 R1 fix: a takeable note marked addToNotes:false is a tray item, not a Notepad page. Route-level
 * proofs (world, container take and return, give_item reward, NPC gift, reload restore). REAL inventory.js, interactions.js, container-minigame.js and npc-manager.js, with stand-ins for
 * their other imports and a scripted fetch. Three pickup paths:
 *   world:       interactions.js handleObjectInteraction on a takeable note;
 *   viewer:      a readable container note (reader, then returnToContainerAfterNotes);
 *   take:        a takeable container note with no readable text (takeItem).
 * No server, no browser.
 * Run: node test/js/kept-note-routes.test.mjs
 */
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'kept-note-routes-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
const dataUrl = (src) => 'data:text/javascript,' + encodeURIComponent(src).replace(/'/g, '%27');

// inventory.js (real) and what it imports
put('core/rooms.js', 'export const rooms = {};\n');
put('systems/ink/ink-engine.js', 'export default class InkEngine {}\n');
put('config.js', "export const CSRF_TOKEN = 'x';\n");
put('ui/info-label.js', 'export function setHudLabel() {} export function clearHudLabel() {}\n');
for (const rel of ['systems/forced-minigame-guard.js', 'systems/consumables.js', 'systems/inventory.js']) copy(rel);

// interactions.js (real), its other imports stubbed
const condText = readFileSync(join(js, 'utils/conditional-text.js'), 'utf8')
  .split("'./parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const reqHint = readFileSync(join(js, 'systems/requires-item-hint.js'), 'utf8')
    .split("'../utils/conditional-text.js'").join(`'${dataUrl(condText)}'`);
const stubs = {
    '../utils/constants.js': 'export const INTERACTION_RANGE=0, INTERACTION_RANGE_SQ=0, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
    '../core/player.js': 'export function facePlayerToward(){}',
    './unlock-system.js': 'export function handleUnlock(){}',
    './doors.js': 'export function handleDoorInteraction(){}',
    './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
    './ui-sounds.js': 'export function playUISound(n){ (globalThis.__uiSoundLog || []).push(n); } export function playGameSound(){}',
    './apply-actions.js': 'export function applyActions(){}',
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
    './inventory-menu.js': 'export function hasTriggerOnInteract(d){return Array.isArray(d && d.triggerOnInteract);} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}',
};
let interactionsSrc = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
for (const [spec, body] of Object.entries(stubs)) {
    const before = interactionsSrc;
    interactionsSrc = interactionsSrc.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
    if (interactionsSrc === before) throw new Error(`import specifier not found to stub: ${spec}`);
}
// the rooms stub is the same file inventory.js uses
interactionsSrc = interactionsSrc.split("'../core/rooms.js'").join("'../core/rooms.js'");
put('systems/interactions.js', interactionsSrc);

// container-minigame.js (real) and the files its container tests copy
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
put('utils/conditional-text.js', 'export function resolveObjectField(o, f, d) { return (o && o[f] != null) ? o[f] : d; }\n');
for (const rel of ['utils/escape-html.js', 'utils/more-below.js', 'utils/scroll-cue.js', 'utils/computer-keywords.js', 'utils/pc-monitor.js',
    'utils/npc-headshot.js', 'utils/pc-taskbar.js', 'utils/author-html.js', 'utils/remote-host-text.js', 'utils/compromise-bolt.js',
    'utils/sync-before-fetch.js', 'utils/desktop-answer.js', 'utils/container-read.js', 'minigames/container/container-item-image.js',
    'minigames/framework/base-minigame.js', 'minigames/container/container-minigame.js', 'minigames/container/cached-accounts-panel.js', 'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js', 'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js']) copy(rel);

// npc-manager.js (real)
put('systems/npc-los.js', readFileSync(join(js, 'systems/npc-los.js'), 'utf8'));
put('systems/talk-busy.js', readFileSync(join(js, 'systems/talk-busy.js'), 'utf8'));
put('systems/timed-text-hold.js', readFileSync(join(js, 'systems/timed-text-hold.js'), 'utf8'));
put('minigames/phone-chat/phone-chat-speaker.js', readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
copy('systems/npc-manager.js');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const url = (rel) => pathToFileURL(join(dir, rel)).href;
const inv = await import(url('systems/inventory.js'));
const { handleObjectInteraction } = await import(url('systems/interactions.js'));
const cm = await import(url('minigames/container/container-minigame.js'));
const { default: NPCManager } = await import(url('systems/npc-manager.js'));
const { ContainerMinigame, returnToContainerAfterNotes } = cm;

// ---- scripted world ----
let order;           // what happened, in order
let events;          // item_picked_up events
let posts;           // POST /inventory requests
let plan;            // answers for the next POSTs: 'ok' | 'refuse' | 'throw' (last one repeats)
let toasts;
let readers = [];
let serverContents;
let dispatcher;
let varEvents = []; // names of global_variable_changed:* emits
let refuseIds = new Set(); // ids the fake server holds without takeable: it refuses their add, as games_controller does

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) {
            if (name.startsWith('global_variable_changed:')) varEvents.push(name);
            if (name.startsWith('item_picked_up')) { events.push({ name, data }); order.push(`event:${name}`); }
            (listeners.get(name) || []).slice().forEach(cb => cb(data));
        }
    };
}

function reset({ gameId = 7, answers = ['ok'] } = {}) {
    readers = []; order = []; events = []; varEvents = []; posts = []; plan = [...answers]; toasts = [];
    refuseIds = new Set(); globalThis.__uiSoundLog = [];
    serverContents = [];
    dispatcher = makeDispatcher();
    document.body.innerHTML = '<div id="mg"></div><div id="inventory-container"></div>';
    for (const k of Object.keys(window)) if (/^(pendingContainerReturn)$/.test(k)) window[k] = null;
    Object.assign(window, {
        breakEscapeConfig: gameId ? { gameId } : {},
        gameId: undefined,
        lockRef: item => item?.opens_lock || item?.key_id || null,
        inventory: { items: [] },
        gameState: { notes: [], globalVariables: {} },
        gameScenario: {},
        player: { x: 0, y: 0 },
        currentPlayerRoom: 'room_a',
        eventDispatcher: dispatcher,
        playUISound: (n) => { order.push(`sound:${n}`); },
        gameAlert: (msg, kind) => { toasts.push([msg, kind]); order.push('toast'); },
        addNote: (title, text) => { const n = { title, text, read: false }; window.gameState.notes.push(n); return n; },
        startNotesMinigame: (...a) => { order.push('reader-opened'); readers.push(a); },
        announcePickup: inv.announcePickup,
        expectPanelWithin: () => {}, clearExpectedPanel: () => {}, announceNoteAdded: () => {},
        handleObjectInteraction,
        containerReturnArm: () => ({ at: 0, room: 'room_a' }),
        containerReturnBlocked: () => null,
        returnToContainerAfterNotes,
        MinigameFramework: { currentMinigame: null, endMinigame() {}, mainGameScene: {}, init() {}, startMinigame() { order.push('container-reopened'); } },
    });
    window.addToInventory = inv.addToInventory;
    window.takeNoteAndAnnounce = inv.takeNoteAndAnnounce;
    globalThis.fetch = window.fetch = async (u, init = {}) => {
        if (init.method === 'POST' && /\/inventory$/.test(u)) {
            posts.push(JSON.parse(init.body));
            const how = refuseIds.has(posts[posts.length - 1].item?.id) ? 'refuse' : (plan.length > 1 ? plan.shift() : plan[0]);
            order.push(`post:${how}`);
            if (how === 'throw') throw new Error('network down');
            return { ok: true, status: 200, json: async () => { order.push('answered'); return how === 'ok' ? { success: true } : { success: false, message: 'no' }; } };
        }
        return { ok: true, status: 200, statusText: 'OK', json: async () => ({ contents: serverContents.map(c => ({ ...c })) }) };
    };
}
const settle = (ms = 20) => new Promise(r => setTimeout(r, ms));
const notes = () => events.filter(e => e.name === 'item_picked_up:notes');

const worldNote = (extra = {}) => ({
    objectId: 'n1', name: 'notes',
    scenarioData: { type: 'notes', id: 'n1', name: 'Memo', text: 'Hello', readable: true, takeable: true, ...extra },
});


async function openContainer(items) {
    serverContents = items;
    window.MinigameFramework.currentMinigame = null;
    const containerItem = { scenarioData: { id: 'drawer', type: 'safe', name: 'Drawer', locked: false } };
    const mg = new ContainerMinigame(document.getElementById('mg'), { title: 'Drawer', containerItem, contents: items.map(i => ({ ...i })), isTakeable: false });
    window.MinigameFramework.currentMinigame = mg;
    await mg.init();
    return mg;
}
const slotEl = () => document.querySelector('.container-content-slot > *');
const slots = () => document.querySelectorAll('#inventory-container .inventory-slot').length;
const KEPT = (extra = {}) => ({ type: 'notes', id: 'k1', name: 'Handover sheet', text: 'Pages', readable: true, takeable: true, addToNotes: false, ...extra });
const keptWorld = (extra = {}) => ({ objectId: 'k1', name: 'notes', scenarioData: KEPT(extra) });
const READ = { onRead: { setVariable: { sheet_read: true } } };
const varEmits = (n) => varEvents.filter(e => e === 'global_variable_changed:' + n).length;
const eventsOf = () => events.filter(e => e.name === 'item_picked_up:notes');

// M1: the real handler path
test('M1 world: a kept note taken in the world opens a filed page, fills one slot, one toast, no Notepad entry', async () => {
    reset();
    const s = keptWorld(READ);
    handleObjectInteraction(s);
    await settle();
    assert.equal(readers.length, 1, 'the reader opened');
    assert.equal(readers[0][3], null, 'no page to go to');
    assert.equal(readers[0][5], false, 'autoAddToNotes false: the Notepad does not get it');
    assert.equal(slots(), 1, 'one tray slot');
    assert.deepEqual(toasts, [['Picked up Handover sheet', 'info']], 'one pickup toast');
    assert.equal(eventsOf().length, 1, 'one item_picked_up');
    assert.equal(window.gameState.notes.length, 0, 'nothing in the Notepad');
    assert.equal(window.gameState.globalVariables.sheet_read, true, 'onRead ran once');
    assert.equal(varEmits('sheet_read'), 1, 'one emit for the world read');
});

test('M1 world: re-reading the held kept note from the tray opens the filed page again, adds nothing', async () => {
    reset();
    handleObjectInteraction(keptWorld(READ));
    await settle();
    const held = window.inventory.items[0];
    readers.length = 0; toasts.length = 0;
    assert.equal(varEmits('sheet_read'), 1);
    handleObjectInteraction(held);
    await settle();
    assert.equal(varEmits('sheet_read'), 2, 'a tray reopen fires its read once more, not twice');
    assert.equal(readers.length, 1);
    assert.equal(readers[0][5], false);
    assert.equal(slots(), 1);
    assert.equal(window.gameState.notes.length, 0);
    assert.equal(eventsOf().length, 1, 'no second event');
    assert.deepEqual(toasts, [], 'no toast on a re-read');
});

test('M1 regression: an ordinary takeable note still goes to the Notepad with no slot and no pickup toast', async () => {
    reset();
    handleObjectInteraction(worldNote());
    await settle();
    assert.equal(readers[0][5], undefined, 'default autoAddToNotes (true)');
    assert.equal(slots(), 0);
    assert.deepEqual(toasts, []);
    assert.equal(eventsOf().length, 1);
});

// m1: container take and return
test('m1 container: a kept note taken from a container gets one "Picked up" toast, no "Already in inventory", no Notepad notice', async () => {
    reset();
    const mg = await openContainer([KEPT({ id: 'kc1', ...READ })]);
    const item = mg.contents[0];
    mg.handleInteractiveItem(item, slotEl());
    await settle();
    window.returnToContainerAfterNotes();
    await settle();
    assert.equal(slots(), 1);
    assert.equal(posts.length, 1, 'the return does not add again');
    assert.equal(varEmits('sheet_read'), 1, 'one emit for the container click');
    assert.equal(toasts.filter(t => /Already in inventory/.test(t[0])).length, 0);
    assert.equal(toasts.filter(t => /Picked up/.test(t[0])).length, 1, JSON.stringify(toasts));
    assert.equal(toasts.filter(t => /notes/.test(t[0])).length, 0, 'not announced as a Notepad note');
    assert.equal(eventsOf().length, 1);
    assert.equal(window.gameState.notes.length, 0);
    // The held copy is a new tray item: no read flag carries over from the container's hand-off.
    handleObjectInteraction(window.inventory.items[0]);
    await settle();
    assert.equal(varEmits('sheet_read'), 2, 'a tray reopen of a container note fires once more');
});

// m2: give_item reward, NPC gift, reload restore, gameDisplay world note
const stubAddNote = () => {};
test('m2 give_item: a kept reward note gets a slot, runs onRead and sends item_picked_up once, no Notepad entry', async () => {
    reset();
    const { applyActions } = await import('data:text/javascript;base64,' + Buffer.from(readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
        .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
        .split("'../utils/escape-html.js'").join(`'${dataUrl('export const escapeHtml = (s) => String(s == null ? "" : s);')}'`)
        .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
        .split("'../utils/conditional-text.js'").join(`'${dataUrl(condText)}'`)
        .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal() {}')}'`)
        .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')}'`)).toString('base64'));
    applyActions([{ type: 'give_item', item: KEPT({ id: 'reward1', ...READ }) }]);
    await settle();
    assert.equal(slots(), 1);
    assert.equal(eventsOf().length, 1, 'item_picked_up once');
    assert.equal(window.gameState.globalVariables.sheet_read, true, 'onRead ran');
    assert.equal(window.gameState.notes.length, 0);
    assert.deepEqual(toasts, [['Picked up Handover sheet', 'info']]);
});

test('m2 give_item: an ordinary reward note still goes to the Notepad (no slot)', async () => {
    reset();
    await inv.addToInventory({ objectId: 'action_item_x_1', name: 'notes', scenarioData: { type: 'notes', id: 'r2', name: 'Plain', text: 'abc', ...READ }, setVisible() {} });
    assert.equal(slots(), 0);
    assert.equal(window.gameState.notes.length, 1);
    assert.equal(eventsOf().length, 1);
});

test('m2 NPC gift: a kept note is one slot, one toast, onRead once, no Notepad entry', async () => {
    reset();
    const { NPCGameBridge } = await import(pathToFileURL(join(js, 'systems/npc-game-bridge.js')).href);
    const npc = { id: 'tomasz', itemsHeld: [KEPT({ id: 'gift1', ...READ })] };
    window.npcManager = { getNPC: () => npc };
    const r = await new NPCGameBridge().giveItem('tomasz', 'notes');
    assert.equal(r.success, true);
    assert.equal(slots(), 1);
    assert.deepEqual(toasts, [['Picked up Handover sheet', 'info']], JSON.stringify(toasts));
    assert.equal(window.gameState.notes.length, 0);
    assert.equal(eventsOf().length, 1, 'item_picked_up once');
    assert.equal(window.gameState.globalVariables.sheet_read, true);
});

test('m2 NPC gift: an ordinary note gift still goes to the Notepad with its one toast', async () => {
    reset();
    const { NPCGameBridge } = await import(pathToFileURL(join(js, 'systems/npc-game-bridge.js')).href);
    const npc = { id: 'tomasz', itemsHeld: [{ type: 'notes', id: 'gift2', name: 'Plain', text: 'abc' }] };
    window.npcManager = { getNPC: () => npc };
    await new NPCGameBridge().giveItem('tomasz', 'notes');
    assert.equal(slots(), 0);
    assert.equal(window.gameState.notes.length, 1);
    assert.deepEqual(toasts, [['Added "Plain" to your notes.', 'info']]);
});

test('m2 restore: a kept note restored on reload gets a slot and fires nothing', async () => {
    reset();
    await inv.addToInventory({ objectId: 'k1', name: 'notes', _restoredFromSave: true, scenarioData: KEPT({ ...READ, onPickup: { setVariable: { picked: true } } }), setVisible() {} });
    assert.equal(slots(), 1);
    assert.equal(eventsOf().length, 0);
    assert.equal(window.gameState.globalVariables.picked, undefined);
});

test('m2 gameDisplay: a kept note read in place and taken keeps its onPickup and its event, with one toast', async () => {
    reset();
    window.gameDisplay = () => Promise.resolve();
    const s = keptWorld({ readDisplay: 'gameDisplay', onPickup: { setVariable: { picked: true } } });
    handleObjectInteraction(s);
    await settle();
    assert.equal(slots(), 1);
    assert.equal(window.gameState.globalVariables.picked, true, 'onPickup ran');
    assert.equal(eventsOf().length, 1);
    assert.equal(toasts.filter(t => /Picked up/.test(t[0])).length, 1, JSON.stringify(toasts));
    assert.equal(window.gameState.notes.length, 0);
    delete window.gameDisplay;
});
