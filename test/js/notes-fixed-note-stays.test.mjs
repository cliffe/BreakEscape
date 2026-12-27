/**
 * A fixed (takeable:false) world note, such as a wall calendar, is copied to the Notepad when read
 * but stays in the room so it can be read again. A takeable note leaves the room through
 * addToInventory once the server accepts the take, never through the reader.
 * REAL interactions.js handleObjectInteraction, inventory.js and notes-minigame.js, with stand-ins
 * for the other imports, a scripted fetch and RoomStateSync. No server, no browser.
 * Run: node test/js/notes-fixed-note-stays.test.mjs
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

// NOTES_JS lets a run point the reader at another tree's notes-minigame.js (the main-fails check)
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const notesJs = process.env.NOTES_JS || join(js, 'minigames/notes/notes-minigame.js');
const dir = mkdtempSync(join(tmpdir(), 'notes-fixed-note-stays-'));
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
    .replace("'./parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`);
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
put('systems/interactions.js', interactionsSrc);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const url = (rel) => pathToFileURL(join(dir, rel)).href;
const inv = await import(url('systems/inventory.js'));
const { rooms } = await import(url('core/rooms.js'));
const { handleObjectInteraction, restoreWifiCardsSeen } = await import(url('systems/interactions.js'));
const { NotesMinigame } = await import(pathToFileURL(notesJs).href);
const realAddNote = window.addNote; // reset() puts a stand-in over it
const { TextFileMinigame } = await import(pathToFileURL(join(js, 'minigames/text-file/text-file-minigame.js')).href);
const { MailClientMinigame } = await import(pathToFileURL(join(js, 'minigames/mail-client/mail-client-minigame.js')).href);

let removedOnServer;
let plan;
const settle = (ms = 20) => new Promise(r => setTimeout(r, ms));

function reset(answer = 'ok') {
    removedOnServer = []; plan = answer;
    document.body.innerHTML = '<div id="mg"></div>';
    for (const k of Object.keys(rooms)) delete rooms[k];
    Object.assign(window, {
        breakEscapeConfig: { gameId: 7 },
        lockRef: item => item?.opens_lock || item?.key_id || null,
        inventory: { items: [] },
        gameState: { notes: [], globalVariables: {} },
        gameScenario: {},
        player: { x: 0, y: 0 },
        currentPlayerRoom: 'room_a',
        eventDispatcher: { on() {}, off() {}, emit() {} },
        playUISound() {}, gameAlert() {},
        expectPanelWithin: () => {}, clearExpectedPanel: () => {}, announceNoteAdded: () => {},
        RoomStateSync: { removeItemFromRoom: async (r, id) => { removedOnServer.push([r, id]); } },
        takeNoteAndAnnounce: inv.takeNoteAndAnnounce,
        addToInventory: inv.addToInventory,
        addNote: (title, text) => { const n = { id: title, title, text, read: false }; window.gameState.notes.push(n); return n; },
        // the real reader, opened as interactions.js opens it
        startNotesMinigame: (item, text, obs, nav, ...rest) => {
            const mg = new NotesMinigame(document.getElementById('mg'), {
                title: item.scenarioData.name, noteContent: text, originalNoteContent: text,
                autoAddToNotes: rest[0] !== false, item
            });
            mg.init?.();
            mg.start();
        },
    });
    globalThis.fetch = window.fetch = async (u, init = {}) => {
        if (init.method === 'POST' && /\/inventory$/.test(u)) {
            return { ok: true, status: 200, json: async () => plan === 'ok' ? { success: true } : { success: false, message: 'no' } };
        }
        return { ok: true, status: 200, statusText: 'OK', json: async () => ({ contents: [] }) };
    };
}

// a world note as the room loader makes it: one sprite, also held in rooms[room].objects
function worldNote(takeable) {
    const s = {
        objectId: 'n_' + takeable, name: 'notes', roomId: 'room_a', visible: true, active: true,
        setVisible(v) { this.visible = v; },
        scenarioData: { type: 'notes', id: 'n_' + takeable, name: 'Break Room Calendar', text: 'Friday the 14th is circled.', readable: true, takeable },
    };
    rooms.room_a = { objects: { [s.objectId]: s } };
    return s;
}

test('fixed note: copied to the Notepad once, stays visible and active, not recorded removed, no duplicate on re-read', async () => {
    reset();
    const s = worldNote(false);
    handleObjectInteraction(s);
    await settle();
    assert.equal(window.gameState.notes.length, 1, 'added to the Notepad');
    assert.equal(s.visible, true, 'still visible');
    assert.equal(s.active, true, 'still interactive');
    assert.equal(rooms.room_a.objects[s.objectId], s, 'still a room object');
    assert.deepEqual(removedOnServer, [], 'not recorded as removed');
    handleObjectInteraction(s);
    await settle();
    assert.equal(window.gameState.notes.length, 1, 'a re-read adds no duplicate');
    assert.equal(s.visible, true);
    assert.equal(s.active, true);
    assert.deepEqual(removedOnServer, []);
});

test('takeable note: addToInventory removes it from the room after a successful take', async () => {
    reset();
    const s = worldNote(true);
    handleObjectInteraction(s);
    await settle();
    assert.equal(window.gameState.notes.length, 1);
    assert.equal(s.visible, false, 'hidden');
    assert.equal(s.active, false, 'inactive');
    assert.deepEqual(removedOnServer, [['room_a', 'n_true']], 'recorded removed once');
});

test('takeable note: the reader alone does not remove it (the take is still pending)', async () => {
    reset();
    const s = worldNote(true);
    handleObjectInteraction(s);   // reader opens synchronously; the take has not answered yet
    assert.equal(window.gameState.notes.length, 1);
    assert.equal(s.visible, true, 'the reader left it in the room');
    assert.equal(s.active, true);
    assert.deepEqual(removedOnServer, []);
    await settle();
});

test('takeable note whose take fails stays in the room', async () => {
    reset('refuse');
    const s = worldNote(true);
    handleObjectInteraction(s);
    await settle();
    assert.equal(s.visible, true, 'still visible');
    assert.equal(s.active, true, 'still active');
    assert.equal(s.scenarioData.takeable, true, 'takeable again for a retry');
    assert.deepEqual(removedOnServer, [], 'nothing recorded removed');
});

// Review R1 M3: the wifiCardsSeen hook itself, through the real handleObjectInteraction. A fixed
// text read in place (a text file, a gameDisplay card with addToNotes false) records its id; a
// takeable note and a fixed note that goes to the Notepad do not.
function fixedThing(scenarioData) {
    const s = { objectId: scenarioData.id, name: scenarioData.type, roomId: 'room_a', visible: true, active: true,
        setVisible(v) { this.visible = v; }, scenarioData };
    rooms.room_a = { objects: { [s.objectId]: s } };
    return s;
}

test('wifiCardsSeen: a fixed text file read in the text file reader records its id', async () => {
    reset();
    const opened = [];
    window.MinigameFramework = { mainGameScene: {}, startMinigame: (name) => opened.push(name) };
    handleObjectInteraction(fixedThing({ type: 'text_file', id: 'tf1', name: 'wifi.txt', text: 'GuestNet Lantern-42', takeable: false }));
    await settle();
    delete window.MinigameFramework;
    assert.deepEqual(opened, ['text-file'], 'the reader opened (the branch that returns early)');
    assert.deepEqual(window.gameState.wifiCardsSeen, { tf1: true });
});

test('wifiCardsSeen: a gameDisplay card with addToNotes false records its id', async () => {
    reset();
    window.gameDisplay = () => {};
    handleObjectInteraction(fixedThing({ type: 'notes1', id: 'card1', name: 'Wall card', text: 'Key Lantern-42',
        readable: true, takeable: false, addToNotes: false, readDisplay: 'gameDisplay' }));
    await settle();
    delete window.gameDisplay;
    assert.deepEqual(window.gameState.wifiCardsSeen, { card1: true });
});

test('wifiCardsSeen: a takeable note and a fixed note that goes to the Notepad record nothing', async () => {
    reset();
    handleObjectInteraction(worldNote(true));
    handleObjectInteraction(worldNote(false));
    await settle();
    assert.equal(window.gameState.wifiCardsSeen, undefined);
});

test('wifiCardsSeen: saved ids are restored on load, so the next card adds to them (review R1 m4)', async () => {
    reset();
    restoreWifiCardsSeen(['old1', 7, '', null]);
    restoreWifiCardsSeen(undefined);
    window.gameDisplay = () => {};
    handleObjectInteraction(fixedThing({ type: 'notes1', id: 'card2', name: 'Wall card', text: 'Key Lantern-42',
        readable: true, takeable: false, addToNotes: false, readDisplay: 'gameDisplay' }));
    await settle();
    delete window.gameDisplay;
    assert.deepEqual(window.gameState.wifiCardsSeen, { old1: true, card2: true });
});

// Review R2-M1: the player's own notes raise note_saved (the capture log's signal, not note_added,
// which missions listen to), through the real window.addNote and each real route to it.
function signals() {
    const names = [];
    window.addNote = realAddNote;
    window.eventDispatcher = { on() {}, off() {}, emit: (name) => names.push(name) };
    return () => names.filter(n => n === 'note_saved' || n === 'note_added');
}

test('note_saved: a fixed note read into the Notepad raises it once, and a re-read does not', async () => {
    reset();
    const heard = signals();
    const s = worldNote(false);
    handleObjectInteraction(s);
    await settle();
    handleObjectInteraction(s);
    await settle();
    assert.equal(window.gameState.notes.length, 1);
    assert.deepEqual(heard(), ['note_saved']);
});

test('note_saved: "Add to Notepad" in the text file reader raises it', async () => {
    reset();
    const heard = signals();
    // as notes-minigame.js takes its arguments: the sixth says "add to the Notepad"
    window.startNotesMinigame = (item, text, obs, nav, hideNav, autoAdd) => new NotesMinigame(document.getElementById('mg'), {
        title: item.scenarioData.name, noteContent: text, originalNoteContent: text, autoAddToNotes: autoAdd, item
    }).start();
    const reader = new TextFileMinigame(document.getElementById('mg'), { fileName: 'wifi.txt', fileContent: 'GuestNet Lantern-42' });
    reader.init();
    reader.start();
    reader.gameContainer.querySelector('#minigame-notebook').click();
    await settle(700);
    assert.equal(window.gameState.notes.length, 1);
    assert.deepEqual(heard(), ['note_saved']);
});

test('note_saved: a selection saved from mail raises it', () => {
    reset();
    const heard = signals();
    MailClientMinigame.prototype._saveSelection.call({}, 'Guest key Lantern-42');
    assert.equal(window.gameState.notes.length, 1);
    assert.deepEqual(heard(), ['note_saved']);
});
