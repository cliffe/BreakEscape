/**
 * PC notes stay in the monitor frame (UX slice 2c R4 m5): a readable note opened from a PC's
 * desktop uses the text-file reader inside that PC's frame, and does what the Notes viewer does:
 * one Notepad copy, one "Note Added", one take, and the same returns.
 * REAL interactions.js, inventory.js, container-minigame.js, minigame-manager.js,
 * text-file-minigame.js and notes-minigame.js, with stand-ins for interactions.js's other
 * imports and a scripted fetch. No server, no browser.
 * Run: node test/js/pc-note-in-monitor.test.mjs
 */
import './helpers/phaser-alive-fs.mjs';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

reapAfterTests();
for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const root = mkdtempSync(join(tmpdir(), 'pc-note-monitor-'));
const dir = join(root, 'app');
process.on('exit', () => rmSync(root, { recursive: true, force: true }));
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
const dataUrl = (src) => 'data:text/javascript,' + encodeURIComponent(src).replace(/'/g, '%27');

mkdirSync(join(root, 'js/core'), { recursive: true });
writeFileSync(join(root, 'js/core/player.js'), 'export function setPlayerInput() {}\n');
put('package.json', '{"type":"module"}\n');

// inventory.js (real) and what it imports
put('core/rooms.js', 'export const rooms = {};\n');
put('systems/ink/ink-engine.js', 'export default class InkEngine {}\n');
put('config.js', "export const CSRF_TOKEN = 'x';\n");
put('ui/info-label.js', 'export function setHudLabel() {} export function clearHudLabel() {}\n');
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
put('utils/conditional-text.js', 'export function resolveObjectField(o, f, d) { return (o && o[f] != null) ? o[f] : d; }\n');
for (const rel of ['systems/forced-minigame-guard.js', 'systems/consumables.js', 'systems/inventory.js',
    // the container, the frame and both readers
    'utils/escape-html.js', 'utils/more-below.js', 'utils/scroll-cue.js', 'utils/computer-keywords.js', 'utils/pc-monitor.js',
    'utils/npc-headshot.js', 'utils/pc-taskbar.js', 'utils/author-html.js', 'utils/remote-host-text.js', 'utils/compromise-bolt.js',
    'utils/sync-before-fetch.js', 'utils/desktop-answer.js', 'utils/container-read.js', 'utils/note-markdown.js', 'systems/notice-style.js', 'utils/test-state-text.js', 'utils/note-read-on-open.js',
    'utils/overlay-open.js', 'minigames/container/container-item-image.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/minigame-manager.js', 'minigames/container/container-minigame.js',
    'minigames/container/cached-accounts-panel.js', 'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js', 'systems/pc-sessions.js',
    'systems/mfa-client.js', 'systems/helpdesk-client.js', 'minigames/notes/notes-minigame.js',
    'minigames/text-file/text-file-minigame.js']) copy(rel);

// interactions.js (real), its other imports stubbed (as kept-note-routes.test.mjs)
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
    './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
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
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.PointerEvent = dom.window.PointerEvent || dom.window.MouseEvent;
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;

const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const inv = await imp('systems/inventory.js');
const { handleObjectInteraction } = await imp('systems/interactions.js');
const cm = await imp('minigames/container/container-minigame.js');
const notesMod = await imp('minigames/notes/notes-minigame.js');
const textMod = await imp('minigames/text-file/text-file-minigame.js');
const { MinigameFramework } = await imp('minigames/framework/minigame-manager.js');
const realAddNote = window.addNote; // notes-minigame.js defines it on import

// ---- the world ----
let started;   // { id, params } of every minigame started, in order
let posts;     // POST /inventory bodies
let events;    // item_picked_up:* event names
let alerts;    // every toast, as { m, title }
let varEmits;  // global_variable_changed:* names
let answer;    // what the server says to an add: 'ok' | 'refuse'
let shown;     // the container's items on the server (minus what was added)

function reset({ serverAnswer = 'ok' } = {}) {
    // Close anything a previous test left, before its state is replaced
    if (MinigameFramework.currentMinigame) MinigameFramework.endMinigame(false, null);
    started = []; posts = []; events = []; alerts = []; varEmits = []; answer = serverAnswer; shown = [];
    document.body.innerHTML = '<div id="inventory-container"></div>';
    for (const k of Object.keys(MinigameFramework.registeredScenes)) delete MinigameFramework.registeredScenes[k];
    MinigameFramework.currentMinigame = null;
    MinigameFramework.mainGameScene = {};
    MinigameFramework.registerScene('container', cm.ContainerMinigame);
    MinigameFramework.registerScene('notes', notesMod.NotesMinigame);
    MinigameFramework.registerScene('text-file', textMod.TextFileMinigame);
    const startMinigame = (id, container, params) => {
        started.push({ id, params });
        return MinigameFramework.startMinigame(id, container, params);
    };
    Object.assign(window, {
        // the real framework, with each start recorded
        MinigameFramework: new Proxy(MinigameFramework, { get: (t, k) => (k === 'startMinigame' ? startMinigame : t[k]) }),
        pendingContainerReturn: null, pendingTextFileReturn: null, pendingPhoneReturn: null, pendingConversationReturn: null,
        breakEscapeConfig: { gameId: 7 },
        currentPlayerRoom: 'office',
        inventory: { items: [] },
        gameState: { notes: [], globalVariables: {} },
        gameScenario: {},
        player: { x: 0, y: 0 },
        lockRef: (item) => item?.opens_lock || item?.key_id || null,
        eventDispatcher: {
            on() {}, off() {},
            emit(name) {
                if (name.startsWith('item_picked_up')) events.push(name);
                if (name.startsWith('global_variable_changed:')) varEmits.push(name);
            },
        },
        playUISound: () => {},
        gameAlert: (m, kind, title) => { alerts.push({ m, title }); },
        expectPanelWithin: () => {}, clearExpectedPanel: () => {},
        announcePickup: inv.announcePickup,
        announceNoteAdded: inv.announceNoteAdded,
        noteAddedText: inv.noteAddedText,
        addNote: realAddNote,
        addToInventory: inv.addToInventory,
        takeNoteAndAnnounce: inv.takeNoteAndAnnounce,
        handleObjectInteraction,
        containerReturnArm: () => ({ at: 0, room: 'office' }),
        containerReturnBlocked: (arm, ownClose) => (ownClose ? null : 'not_own_close'),
        returnToContainerAfterNotes: cm.returnToContainerAfterNotes,
        lastNoteClosesToWorld: cm.lastNoteClosesToWorld,
        startContainerMinigame: cm.startContainerMinigame,
        startNotesMinigame: notesMod.startNotesMinigame,
        addReadNoteToNotepad: notesMod.addReadNoteToNotepad, // as minigames/index.js sets it
        returnToTextFileAfterNotes: textMod.returnToTextFileAfterNotes,
    });
    globalThis.fetch = window.fetch = async (url, init = {}) => {
        if (init.method === 'POST' && /\/inventory$/.test(url)) {
            const body = JSON.parse(init.body);
            posts.push(body);
            if (answer === 'ok') shown = shown.filter(i => i.id !== body.item?.id);
            const reply = answer === 'ok' ? { success: true } : { success: false, message: 'no' };
            return { ok: true, status: 200, json: async () => reply };
        }
        return { ok: true, status: 200, statusText: 'OK', json: async () => JSON.parse(JSON.stringify({ contents: shown })) };
    };
}

// past every 100 ms return and its fetch
const settle = (ms = 180) => new Promise(r => setTimeout(r, ms));
const NOTE = (extra = {}) => ({ type: 'notes', id: 'n1', name: 'Desk note', text: 'The cupboard is by the lift', readable: true, takeable: true, ...extra });
const current = () => MinigameFramework.currentMinigame;
const currentId = () => Object.entries(MinigameFramework.registeredScenes).find(([, C]) => current() instanceof C)?.[0] || null;
const startedIds = () => started.map(s => s.id);
const addBtn = () => document.querySelector('#minigame-notebook');
const offersNotepad = () => !!addBtn() && addBtn().style.display !== 'none';
const noteAlerts = () => alerts.filter(a => a.title === 'Note Added');
const listed = () => (current()?.contents || []).map(i => i.id);
const copies = () => window.gameState.notes.map(n => [n.title, n.text]);
const ONE_COPY = [['Desk note', 'The cupboard is by the lift']];
const postedIds = () => posts.map(p => p.item?.id);
// As on main, on both routes: a note has no tray slot, so the add made as the reader opens is
// sent again by returnToContainerAfterNotes (its retry). Two POSTs, one take, one event.
const ONE_TAKE = ['n1', 'n1'];

async function open(items, { pc = true } = {}) {
    shown = items.map(i => ({ ...i }));
    const containerItem = { scenarioData: pc
        ? { id: 'pc1', type: 'pc', name: 'Desk PC', locked: false }
        : { id: 'box1', type: 'suitcase', name: 'Desk drawer', locked: false } };
    cm.startContainerMinigame(containerItem, items.map(i => ({ ...i })), false, pc ? true : null, null);
    await settle(30);
}
/** The player's click on the listed item: the real icon or slot listener. */
async function click(id = 'n1') {
    const mg = current();
    assert.ok(mg instanceof cm.ContainerMinigame, `a container is open to click in (got ${currentId()})`);
    const item = mg.contents.find(i => i.id === id);
    assert.ok(item, `${id} is listed`);
    // a desktop icon (by its name) or a drawer's item image
    const icon = [...document.querySelectorAll('.desktop-icon')]
        .find(n => n.querySelector('.desktop-icon-label')?.textContent === item.name);
    const el = icon || [...document.querySelectorAll('.container-content-slot img')].find(n => n.alt === item.name);
    assert.ok(el, `${item.name} is on screen to click`);
    el.click();
    await settle(40);
    return item;
}
/** The X or Close button of whatever is open. */
async function close() { current().closeByPlayer(); await settle(); }

// ---- which reader ----
test('a PC note opens the text-file reader in the PC frame, not the Notes viewer', async () => {
    reset();
    await open([NOTE()]);
    await click();
    assert.equal(currentId(), 'text-file');
    assert.deepEqual(startedIds(), ['container', 'text-file']);
    const p = started[1].params;
    assert.equal(p.pcScreen?.pcId, 'pc1');
    assert.equal(p.pcScreen?.name, 'Desk PC');
    assert.equal(p.fileName, 'Desk note');
    assert.equal(p.fileContent, 'The cupboard is by the lift');
    assert.ok(current().pcMonitor, 'mounted in the monitor frame');
    assert.ok(offersNotepad());
});

test('the same note in a drawer still opens the Notes viewer, with one copy and one take', async () => {
    reset();
    await open([NOTE()], { pc: false });
    await click();
    assert.equal(currentId(), 'notes');
    assert.ok(!startedIds().includes('text-file'));
    await close();
    assert.deepEqual(copies(), ONE_COPY);
    assert.deepEqual(postedIds(), ONE_TAKE);
    assert.equal(events.length, 1);
    assert.equal(noteAlerts().length, 1);
    assert.equal(current(), null, 'the last note of a drawer closes to the world');
});

// ---- the take ----
test('a takeable PC note is taken once: the same POSTs as the Notes viewer, one item_picked_up, one copy', async () => {
    reset();
    await open([NOTE(), NOTE({ id: 'n2', name: 'Other', text: 'Other text' })]);
    const item = await click();
    await close();
    assert.deepEqual(postedIds(), ONE_TAKE);
    assert.deepEqual(events, ['item_picked_up:notes']);
    assert.deepEqual(copies(), ONE_COPY);
    assert.equal(item.takeable, false);
    assert.equal(currentId(), 'container', 'X goes back to the desktop');
    assert.deepEqual(listed(), ['n2']);
});

test('a refused take makes the note takeable again, with no item_picked_up and the note still listed', async () => {
    reset({ serverAnswer: 'refuse' });
    await open([NOTE()]);
    const item = await click();
    assert.equal(currentId(), 'text-file', 'the reader opens without waiting for the add');
    assert.equal(item.takeable, true);
    await close();
    assert.equal(item.takeable, true);
    assert.equal(events.length, 0);
    assert.equal(currentId(), 'container');
    assert.deepEqual(listed(), ['n1']);
});

// ---- notes with no Notepad copy ----
// addToNotes:false, takeable: a kept note has its tray slot from the reader's own add, so
// returnToContainerAfterNotes does not retry it: one POST, in the Notes viewer and on a PC alike.
// A storeIn note has no tray slot, so it is sent twice (ONE_TAKE).
for (const [label, extra, pc, posted] of [
    ['addToNotes:false', { addToNotes: false }, true, ['n1']],
    ['addToNotes:false', { addToNotes: false }, false, ['n1']],
    ['storeIn', { storeIn: 'case_file' }, true, ONE_TAKE],
]) {
    test(`a takeable ${label} note ${pc ? 'on a PC' : 'in a drawer'} gets no Notepad copy`, async () => {
        reset();
        await open([NOTE(extra), NOTE({ id: 'n2', name: 'Other', text: 'Other text' })], { pc });
        await click();
        assert.equal(currentId(), pc ? 'text-file' : 'notes');
        if (pc) {
            assert.ok(!offersNotepad());
            current().addToNotebook(); // the hidden button's action does nothing either
            await settle(20);
            assert.equal(currentId(), 'text-file');
        }
        await close();
        assert.equal(window.gameState.notes.length, 0);
        assert.equal(noteAlerts().length, 0);
        assert.deepEqual(postedIds(), posted);
        assert.equal(events.length, 1);
    });
}

test('a takeable storeIn note gets no Notepad copy in a drawer either', async () => {
    reset();
    await open([NOTE({ storeIn: 'case_file' })], { pc: false });
    await click();
    assert.equal(currentId(), 'notes');
    await close();
    assert.equal(window.gameState.notes.length, 0);
});

// The rule as on main: only a taken or held note counts as "kept". A fixed note marked
// addToNotes:false gets a Notepad copy from the viewer, and the PC reader mirrors that.
for (const pc of [false, true]) {
    test(`a non-takeable note with addToNotes:false still gets a Notepad copy (${pc ? 'on a PC' : 'Notes viewer'})`, async () => {
        reset();
        await open([NOTE({ takeable: false, addToNotes: false })], { pc });
        await click();
        assert.equal(currentId(), pc ? 'text-file' : 'notes');
        assert.deepEqual(copies(), ONE_COPY);
        if (pc) assert.ok(offersNotepad());
        await close();
        assert.deepEqual(copies(), ONE_COPY);
        assert.equal(posts.length, 0);
    });
}

// ---- re-reads and returns ----
test('a fixed PC note (takeable:false) stays listed; a re-read adds no second copy, no second notice, onRead once per click', async () => {
    reset();
    await open([NOTE({ takeable: false, onRead: { setVariable: { seen: true } } })]);
    await click();
    assert.equal(varEmits.length, 1, 'onRead ran once for the click');
    assert.equal(window.gameState.globalVariables.seen, true);
    await close();
    assert.equal(currentId(), 'container');
    assert.deepEqual(listed(), ['n1'], 'the fixed note stays on the desktop (#525)');
    const noticesAfterFirst = noteAlerts().length;
    await click();
    assert.equal(currentId(), 'text-file');
    assert.equal(varEmits.length, 2, 'and once for the second click');
    await close();
    assert.deepEqual(copies(), ONE_COPY);
    assert.equal(noteAlerts().length, noticesAfterFirst, 'no second "Note Added"');
    assert.deepEqual(listed(), ['n1']);
    assert.equal(posts.length, 0);
});

test('a takeable PC note: the reader X returns to the desktop with one notice', async () => {
    reset();
    await open([NOTE({ onRead: { setVariable: { seen: true } } }), NOTE({ id: 'n2', name: 'Other', text: 'Other text' })]);
    await click();
    await close();
    assert.equal(currentId(), 'container');
    assert.equal(current().params.notice, inv.noteAddedText('Desk note'), 'said in the reopened window');
    assert.equal(noteAlerts().length, 0, 'and not as a toast too');
    assert.equal(varEmits.length, 1);
    assert.equal(window.pendingContainerReturn, null);
});

test('the last takeable PC note: the reader X returns to the desktop with one notice', async () => {
    reset();
    await open([NOTE()]);
    await click();
    await close();
    assert.equal(currentId(), 'container');
    assert.deepEqual(listed(), []);
    assert.equal(noteAlerts().length + (current().params.notice ? 1 : 0), 1);
});

// ---- the Notepad detour ----
for (const takeable of [true, false]) {
    test(`Add to Notepad -> Notepad -> reader -> desktop keeps one copy (${takeable ? 'takeable, taken once' : 'fixed note'})`, async () => {
        reset();
        await open([NOTE({ takeable }), NOTE({ id: 'n2', name: 'Other', text: 'Other text' })]);
        await click();
        addBtn().click();
        await settle(40);
        assert.equal(currentId(), 'notes');
        assert.deepEqual(copies(), ONE_COPY, 'the Notepad opened on the copy made at the read');
        await close();
        assert.equal(currentId(), 'text-file', 'the reader comes back');
        assert.ok(current().pcMonitor, 'still in the frame');
        assert.ok(offersNotepad());
        await close();
        assert.equal(currentId(), 'container', 'then the desktop');
        assert.deepEqual(copies(), ONE_COPY);
        assert.deepEqual(postedIds(), takeable ? ONE_TAKE : []);
        assert.equal(events.filter(e => e === 'item_picked_up:notes').length, takeable ? 1 : 0);
        assert.deepEqual(listed(), takeable ? ['n2'] : ['n1', 'n2']);
        assert.equal(window.pendingContainerReturn, null);
        assert.equal(window.pendingTextFileReturn, null);
    });
}

test('a Notepad opened from the reader and closed by something else still takes the note, and reopens nothing', async () => {
    reset();
    await open([NOTE()]);
    await click();
    addBtn().click();
    await settle(40);
    assert.equal(currentId(), 'notes');
    MinigameFramework.endMinigame(false, null);
    await settle();
    assert.equal(current(), null);
    assert.deepEqual(postedIds(), ONE_TAKE);
    assert.equal(events.length, 1);
    assert.equal(noteAlerts().length, 1);
    assert.equal(window.pendingContainerReturn, null);
    assert.equal(window.pendingTextFileReturn, null);
});

// ---- other ways out ----
test('the bezel X closes the whole PC and still takes the note, with one toast', async () => {
    reset();
    await open([NOTE()]);
    await click();
    const x = document.querySelector('#minigame-close.pc-monitor-close');
    assert.ok(x, 'the X is on the monitor bezel');
    x.click();
    await settle();
    assert.equal(current(), null, 'no desktop reopens');
    assert.deepEqual(postedIds(), ONE_TAKE);
    assert.equal(events.length, 1);
    assert.equal(noteAlerts().length, 1);
    assert.equal(window.pendingContainerReturn, null);
});

test('a reader closed by something else (not the player) still takes the note, and reopens nothing', async () => {
    reset();
    await open([NOTE()]);
    await click();
    MinigameFramework.endMinigame(false, null);
    await settle();
    assert.equal(current(), null);
    assert.deepEqual(postedIds(), ONE_TAKE);
    assert.equal(events.length, 1);
    assert.equal(noteAlerts().length, 1);
    assert.equal(window.pendingContainerReturn, null);
});

// ---- paged from the note to a file, then the Notepad (review R1 M1) ----
const FILE = { type: 'text_file', id: 'f1', name: 'Rota.txt', text: 'Nights: Sam', takeable: false };
for (const [label, extra] of [['with a Notepad copy', { takeable: false }], ['with no Notepad copy', { addToNotes: false }]]) {
    test(`a note reader ${label}, paged to a file, still offers Add to Notepad after the Notepad trip`, async () => {
        reset();
        await open([FILE, NOTE(extra)]);
        await click('f1');
        document.querySelector('.notes-pager-next').click(); // unread: handed to a note reader
        await settle();
        assert.equal(current().getTestState().fileName, 'Desk note');
        document.querySelector('.notes-pager-prev').click();
        await settle(20);
        assert.equal(current().getTestState().fileName, 'Rota.txt', 'paged in place to the file');
        assert.ok(offersNotepad(), 'offered before the trip');
        addBtn().click();
        await settle(40);
        assert.equal(currentId(), 'notes');
        await close();
        assert.equal(current().getTestState().fileName, 'Rota.txt');
        assert.ok(offersNotepad(), 'and after it');
        // back on the note's page: the button only when the note has a Notepad copy
        document.querySelector('.notes-pager-next').click();
        await settle(20);
        assert.equal(offersNotepad(), extra.addToNotes !== false);
    });
}

// ---- paged back to an earlier note, and an observation edited in the Notepad (live proof 2) ----
test('a note paged back to offers its own copy again, and the taskbar names it', async () => {
    reset();
    await open([NOTE({ takeable: false }), NOTE({ id: 'n2', name: 'Other', text: 'Other text', takeable: false })]);
    await click();
    document.querySelector('.notes-pager-next').click(); // unread: handed to a second note reader
    await settle();
    assert.equal(current().getTestState().fileName, 'Other');
    await current().taskbarReady;
    document.querySelector('.notes-pager-prev').click();
    await settle(20);
    assert.equal(current().getTestState().fileName, 'Desk note');
    assert.equal(document.querySelector('.pc-taskbar-window')?.textContent, 'Desk note');
    assert.ok(offersNotepad());
    addBtn().click();
    await settle(40);
    assert.equal(currentId(), 'notes');
    assert.equal(window.gameState.notes.length, 2, 'the Notepad found the copy and added no third');
    await close();
    assert.equal(current().getTestState().fileName, 'Desk note', 'the reader comes back on that note');
    await close();
    assert.equal(currentId(), 'container');
    assert.equal(window.pendingContainerReturn, null);
});

// The copy of the observations at the end of the text (short landscape shows it in place of the bar)
const bodyObs = () => document.querySelector('.pc-file-body .pc-file-obs')?.textContent ?? null;

test('paging in place rebuilds the observations at the end of the text, and drops them with none', async () => {
    reset();
    await open([NOTE({ takeable: false, observations: 'Smudged' }), NOTE({ id: 'n2', name: 'Other', text: 'Other text', takeable: false })]);
    await click();
    assert.equal(bodyObs(), 'Smudged', 'there on open');
    document.querySelector('.notes-pager-next').click(); // unread: handed to a second note reader
    await settle();
    assert.equal(bodyObs(), null, 'none on a page with no observations');
    await current().taskbarReady;
    document.querySelector('.notes-pager-prev').click(); // in place: added back
    await settle(20);
    assert.equal(document.querySelector('.pc-file-status')?.textContent, 'Smudged');
    assert.equal(bodyObs(), 'Smudged');
    document.querySelector('.notes-pager-next').click(); // in place: removed
    await settle(20);
    assert.equal(current().getTestState().fileName, 'Other');
    assert.equal(document.querySelector('.pc-file-status'), null);
    assert.equal(bodyObs(), null);
});

test('an observation edited in the Notepad shows when the reader comes back', async () => {
    reset();
    await open([NOTE({ takeable: false, observations: 'Smudged' })]);
    await click();
    addBtn().click();
    await settle(40);
    window.gameState.notes[0].text = 'The cupboard is by the lift\n\nObservation: Mine now';
    await close();
    assert.equal(currentId(), 'text-file');
    assert.equal(document.querySelector('.pc-file-status')?.textContent, 'Mine now');
    assert.equal(bodyObs(), 'Mine now');
    assert.equal(window.gameState.notes.length, 1);
});

// The in-game screen's width follows the window's height and the post-it, so the icon-only
// Notepad button goes by the file window's width, never the viewport's (PC_FILE_CSS reads
// another copy of the stylesheet, to see this fail on an older one)
test('short landscape: the icon-only Notepad button is a container rule on the file window', () => {
    const css = readFileSync(process.env.PC_FILE_CSS
        || new URL('../../public/break_escape/css/text-file-minigame.css', import.meta.url), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '');
    // The text between the braces of every block whose prelude matches
    const blocks = (src, prelude) => [...src.matchAll(prelude)].map((m) => {
        let depth = 1, i = m.index + m[0].length;
        const from = i;
        for (; depth && i < src.length; i++) depth += src[i] === '{' ? 1 : src[i] === '}' ? -1 : 0;
        return src.slice(from, i - 1);
    });
    const short = blocks(css, /@media \(orientation: landscape\) and \(max-height: 640px\)\s*\{/g).join('\n');
    assert.match(short, /container:\s*pc-file-window\s*\/\s*inline-size/, 'the window is a size container there');
    const narrow = blocks(short, /@container pc-file-window \(max-width: \d+px\)\s*\{/g).join('\n');
    assert.match(narrow, /#minigame-notebook::before\s*\{\s*content:\s*none/, 'icon only by the container\'s width');
    assert.match(narrow, /content:\s*'Notepad'/, 'the short words by the container\'s width too');
    assert.match(narrow, /\.pc-pager-word/);
    assert.doesNotMatch(css, /@media[^{]*landscape[^{]*max-width/, 'no viewport width in a short landscape rule');
    assert.doesNotMatch(css, /max-width:\s*(700|940)px/, 'no viewport rule left');
    assert.equal(css.match(/container(-type)?:[^;]*inline-size/g).length, 1, 'a container nowhere else');
});

// ---- leaving by the taskbar (review R1 M2) ----
for (const [label, extra] of [['a local desktop', {}], ['a network screen', { remote: { footholdId: 'f1' } }]]) {
    test(`Desktop on the taskbar, from a note reader on ${label}: the note is taken once before the desktop draws`, async () => {
        reset();
        const items = [NOTE(), NOTE({ id: 'n2', name: 'Other', text: 'Other text' })];
        shown = items.map(i => ({ ...i }));
        const contents = items.map(i => ({ ...i }));
        const pc = { scenarioData: { id: 'pc1', type: 'pc', name: 'Desk PC', locked: false, contents, ...extra } };
        cm.startContainerMinigame(pc, contents, false, true, null);
        await settle(30);
        await click();
        assert.equal(currentId(), 'text-file');
        await current().taskbarReady;
        const desktopButton = document.querySelector('.pc-start-item[data-place="desktop"]');
        assert.ok(desktopButton, 'Desktop is in the start panel');
        const start = window.startContainerMinigame;
        let pendingAtOpen;
        window.startContainerMinigame = (...args) => { pendingAtOpen = window.pendingContainerReturn; return start(...args); };
        desktopButton.click();
        assert.equal(pendingAtOpen, null, 'the return is spent before the next screen opens');
        await settle();
        assert.equal(currentId(), 'container');
        assert.deepEqual(listed(), ['n2']);
        assert.ok(![...document.querySelectorAll('.desktop-icon-label')].some(n => n.textContent === 'Desk note'), 'its icon is gone');
        assert.equal(noteAlerts().length + (current().params.notice ? 1 : 0), 1, '"Note Added" said once');
        assert.deepEqual(events, ['item_picked_up:notes']);
        assert.deepEqual(postedIds(), ONE_TAKE);
        assert.deepEqual(copies(), ONE_COPY);
        assert.equal(window.pendingContainerReturn, null);
    });
}

// ---- re-read after the player edited the observation (review R1) ----
for (const [label, edited, expected] of [
    ['shows the observation the player edited', 'Mine now', 'Mine now'],
    ['keeps the scenario observation when the player removed theirs', null, 'Smudged'],
]) {
    test(`a PC note re-read ${label}`, async () => {
        reset();
        await open([NOTE({ takeable: false, observations: 'Smudged' })]);
        await click();
        assert.equal(document.querySelector('.pc-file-status')?.textContent, 'Smudged');
        assert.equal(bodyObs(), 'Smudged');
        await close();
        const note = window.gameState.notes[0];
        note.text = 'The cupboard is by the lift' + (edited ? `\n\nObservation: ${edited}` : '');
        await click();
        assert.equal(currentId(), 'text-file');
        assert.equal(document.querySelector('.pc-file-status')?.textContent, expected);
        assert.equal(bodyObs(), expected);
        assert.equal(window.gameState.notes.length, 1);
    });
}
