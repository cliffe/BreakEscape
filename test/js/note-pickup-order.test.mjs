/**
 * Slice 2 of the collect-count plan: a note is stored on the server before item_picked_up goes out.
 * REAL inventory.js, interactions.js, container-minigame.js and npc-manager.js, with stand-ins for
 * their other imports and a scripted fetch. Three pickup paths:
 *   world:       interactions.js handleObjectInteraction on a takeable note;
 *   viewer:      a readable container note (reader, then returnToContainerAfterNotes);
 *   take:        a takeable container note with no readable text (takeItem).
 * No server, no browser.
 * Run: node test/js/note-pickup-order.test.mjs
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
const dir = mkdtempSync(join(tmpdir(), 'note-pickup-order-'));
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
put('utils/parse-literal.js', readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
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
let varEvents;       // names of global_variable_changed:* emits
let posts;           // POST /inventory requests
let plan;            // answers for the next POSTs: 'ok' | 'refuse' | 'throw' (last one repeats)
let toasts;
let serverContents;
let dispatcher;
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
    order = []; events = []; varEvents = []; posts = []; plan = [...answers]; toasts = [];
    refuseIds = new Set(); globalThis.__uiSoundLog = [];
    serverContents = [];
    dispatcher = makeDispatcher();
    document.body.innerHTML = '<div id="mg"></div>';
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
        startNotesMinigame: () => { order.push('reader-opened'); },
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
const varEmits = (n) => varEvents.filter(e => e === 'global_variable_changed:' + n).length;

const worldNote = (extra = {}) => ({
    objectId: 'n1', name: 'notes',
    scenarioData: { type: 'notes', id: 'n1', name: 'Memo', text: 'Hello', readable: true, takeable: true, ...extra },
});

// ---- world path ----

test('world: the event, the sound and the reader come in that order, the event only after the add answered', async () => {
    reset();
    const s = worldNote({ collection_group: 'evidence' });
    handleObjectInteraction(s);
    assert.equal(s.scenarioData.takeable, false, 'takeable cleared at once, so a second click cannot double-add');
    assert.ok(order.includes('reader-opened'), 'the reader opened at once');
    assert.equal(notes().length, 0, 'no event before the add has answered');
    assert.equal(order.includes('sound:item'), false, 'no pickup sound before the add has answered');
    await settle();
    assert.equal(notes().length, 1, 'one event');
    assert.deepEqual(notes()[0].data, { itemType: 'notes', itemName: 'Memo', itemId: 'n1', collectionGroup: 'evidence', roomId: 'room_a' });
    assert.ok(order.indexOf('answered') < order.indexOf('event:item_picked_up:notes'), 'event after the answer');
    assert.ok(order.indexOf('answered') < order.indexOf('sound:item'), 'sound after the answer');
    assert.ok(order.indexOf('reader-opened') < order.indexOf('event:item_picked_up:notes'), 'the reader did not wait for the add');
    assert.equal(s.scenarioData.takeable, false);
    assert.deepEqual(Object.keys(posts[0]).sort(), ['action_type', 'item'], 'the request body gained nothing');
    assert.deepEqual(Object.keys(s.scenarioData).sort(), ['id', 'name', 'readable', 'takeable', 'text', 'type'].concat('collection_group').sort(), 'no key added to the item');
});

test('world: a refused add counts nothing, leaves the note takeable, and a later click retries', async () => {
    reset({ answers: ['refuse', 'throw', 'ok'] });
    const s = worldNote();
    handleObjectInteraction(s);
    await settle();
    assert.equal(notes().length, 0, 'refused: no event');
    assert.equal(order.includes('sound:item'), false, 'refused: no sound');
    assert.equal(s.scenarioData.takeable, true, 'refused: clickable again');
    assert.equal(toasts.length, 1, 'the existing error toast');
    handleObjectInteraction(s);
    await settle();
    assert.equal(notes().length, 0, 'network error: no event');
    assert.equal(s.scenarioData.takeable, true, 'network error: clickable again');
    assert.equal(toasts.length, 2);
    handleObjectInteraction(s);
    await settle();
    assert.equal(notes().length, 1, 'the retry that succeeds counts once');
    assert.equal(s.scenarioData.takeable, false);
});

test('helper: a refused add puts back the takeable value the item had (unset stays unset), and an explicit previous value wins', async () => {
    reset({ answers: ['refuse'] });
    const bare = { scenarioData: { type: 'notes', id: 'u1', name: 'Bare', text: 'x' }, name: 'notes', objectId: 'u1' };
    await inv.takeNoteAndAnnounce(bare);
    assert.equal('takeable' in bare.scenarioData && bare.scenarioData.takeable !== undefined, false, 'not forced to true');
    const cleared = { scenarioData: { type: 'notes', id: 'u2', name: 'Cleared', text: 'x', takeable: false }, name: 'notes', objectId: 'u2' };
    await inv.takeNoteAndAnnounce(cleared, true);
    assert.equal(cleared.scenarioData.takeable, true, 'the caller passes what it cleared');
    assert.equal(notes().length, 0);
});

test('world: a note the player already holds (answered already) is announced once', async () => {
    reset();
    window.inventory.items.push({ scenarioData: { type: 'notes', id: 'n1', name: 'Memo' } });
    handleObjectInteraction(worldNote());
    await settle();
    assert.equal(notes().length, 1);
});

test('world: offline play (no gameId) still counts the pickup', async () => {
    reset({ gameId: null });
    handleObjectInteraction(worldNote());
    await settle();
    assert.equal(posts.length, 0, 'no POST');
    assert.equal(notes().length, 1);
});

// ---- container paths ----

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
const VIEW = (extra = {}) => ({ type: 'notes', id: 'c1', name: 'Rota', text: 'Mon: Ann', readable: true, takeable: true, ...extra });
const SETVAR = { onRead: { setVariable: { rota_read: true } } };

// Open a viewer note and close its reader, as the player does
async function viewAndClose(mg, item, { after = null } = {}) {
    mg.handleInteractiveItem(item, slotEl());
    await settle();
    if (after) await after();
    window.returnToContainerAfterNotes();
    await settle();
}

test('viewer: a takeable container note with a setVariable emits once, after the add (it emitted twice, one before it)', async () => {
    reset();
    const mg = await openContainer([VIEW(SETVAR)]);
    const item = mg.contents[0];
    await viewAndClose(mg, item);
    assert.equal(notes().length, 1);
    assert.ok(order.indexOf('answered') < order.indexOf('event:item_picked_up:notes'));
    assert.ok(order.indexOf('reader-opened') < order.indexOf('event:item_picked_up:notes'));
    assert.equal(mg.contents.includes(item), false, 'the slot is gone');
});

test('viewer: a takeable container note with no setVariable is announced once', async () => {
    reset();
    const mg = await openContainer([VIEW()]);
    await viewAndClose(mg, mg.contents[0]);
    assert.equal(notes().length, 1);
});

test('viewer: a note that cannot be taken (takeable false) with a setVariable emits once from the container, with no add', async () => {
    reset();
    const mg = await openContainer([VIEW({ takeable: false, ...SETVAR })]);
    await viewAndClose(mg, mg.contents[0]);
    assert.equal(posts.length, 0, 'no add');
    assert.equal(notes().length, 1);
});

test('viewer: first add fails, the return add succeeds: one event, slot removed', async () => {
    reset({ answers: ['refuse', 'ok'] });
    const mg = await openContainer([VIEW(SETVAR)]);
    const item = mg.contents[0];
    await viewAndClose(mg, item, { after: () => { assert.equal(notes().length, 0, 'nothing announced while the first add failed'); } });
    assert.equal(posts.length, 2);
    assert.equal(notes().length, 1);
    assert.equal(mg.contents.includes(item), false);
    assert.equal(item.takeable, false, 'taken, so not takeable');
});

test('viewer: first add succeeds, the return add fails: one event, not flipped back to takeable, slot removed', async () => {
    reset({ answers: ['ok', 'refuse'] });
    const mg = await openContainer([VIEW(SETVAR)]);
    const item = mg.contents[0];
    await viewAndClose(mg, item);
    assert.equal(posts.length, 2);
    assert.equal(notes().length, 1);
    assert.equal(item.takeable, false, 'a failed return add does not undo a stored note');
    assert.equal(mg.contents.includes(item), false);
});

test('viewer: both adds fail: no event, the item is takeable again and back in contents', async () => {
    reset({ answers: ['refuse'] });
    const mg = await openContainer([VIEW(SETVAR), VIEW({ id: 'c2', name: 'Other' })]);
    const item = mg.contents[0];
    await viewAndClose(mg, item);
    assert.equal(notes().length, 0);
    assert.equal(item.takeable, true);
    assert.equal(mg.contents[0], item, 'back at its old index');
});

test('viewer: a takeable gameDisplay note is announced once, by whichever add is stored first', async () => {
    reset();
    const closers = [];
    window.gameDisplay = () => new Promise(res => closers.push(res));
    const mg = await openContainer([VIEW({ readDisplay: 'gameDisplay', ...SETVAR })]);
    const item = mg.contents[0];
    mg.handleInteractiveItem(item, slotEl());
    await settle();
    assert.equal(notes().length, 1, 'the first add (takeNoteAndAnnounce) announces once it is stored');
    closers[0]();
    await settle(250);
    assert.equal(notes().length, 1, 'the return on close adds again but does not announce twice');
    delete window.gameDisplay;
});

test('viewer: an unset-takeable readable note with a setVariable emits once from the container, with no add, and keeps no takeable key', async () => {
    reset();
    refuseIds.add('c1');
    const mg = await openContainer([VIEW({ takeable: undefined, ...SETVAR })]);
    const item = mg.contents[0];
    await viewAndClose(mg, item);
    assert.equal(posts.length, 0, 'no add the server would refuse');
    assert.equal(notes().length, 1, 'the read-in-place emit, as on main');
    assert.equal(item.takeable, undefined, 'takeable not written onto the item');
});

test('viewer: a takeable gameDisplay note plays the pickup sound once, after the add answered', async () => {
    reset();
    const closers = [];
    window.gameDisplay = () => new Promise(res => closers.push(res));
    const mg = await openContainer([VIEW({ readDisplay: 'gameDisplay' })]);
    mg.handleInteractiveItem(mg.contents[0], slotEl());
    await settle();
    assert.deepEqual(globalThis.__uiSoundLog, [], 'no immediate pickup sound from interactions.js');
    closers[0]();
    await settle(250);
    assert.equal(order.filter(o => o === 'sound:item').length, 1, 'one pickup sound');
    assert.equal(globalThis.__uiSoundLog.length, 0);
    assert.equal(notes().length, 1);
    delete window.gameDisplay;
});

test('viewer: a gameDisplay note is still announced once if the pending return is replaced', async () => {
    reset();
    const closers = [];
    window.gameDisplay = () => new Promise(res => closers.push(res));
    const mg = await openContainer([VIEW({ readDisplay: 'gameDisplay' })]);
    mg.handleInteractiveItem(mg.contents[0], slotEl());
    await settle();
    window.pendingContainerReturn = { other: true };
    closers[0]();
    await settle(250);
    assert.equal(notes().length, 1, 'announced by the first add though the return never ran');
    assert.equal(order.filter(o => o === 'sound:item').length, 1);
    window.pendingContainerReturn = null;
    delete window.gameDisplay;
});

test('take: a takeable note with no readable text (setVariable) emits once, after the add', async () => {
    reset();
    const mg = await openContainer([{ type: 'notes', id: 't1', name: 'Scrap', text: 'x', takeable: true, ...SETVAR }]);
    mg.handleInteractiveItem(mg.contents[0], slotEl());
    await settle();
    assert.equal(notes().length, 1);
    assert.ok(order.indexOf('answered') < order.indexOf('event:item_picked_up:notes'), 'after the add');
});

test('take: the same note, refused: no event, and the note stays in the container', async () => {
    reset({ answers: ['refuse'] });
    const mg = await openContainer([{ type: 'notes', id: 't1', name: 'Scrap', text: 'x', takeable: true, ...SETVAR }]);
    const item = mg.contents[0];
    mg.handleInteractiveItem(item, slotEl());
    await settle();
    assert.equal(notes().length, 0);
    assert.ok(mg.contents.includes(item));
});

test('take: a takeable item that is not a note keeps one event (addToInventory emits it; the container no longer does)', async () => {
    reset();
    document.body.insertAdjacentHTML('beforeend', '<div id="inventory-container"><div id="inventory-container-slots"></div></div>');
    window.inventory = { items: [] };
    const mg = await openContainer([{ type: 'lockpick', id: 'lp1', name: 'Pick', takeable: true, ...SETVAR }]);
    mg.handleInteractiveItem(mg.contents[0], slotEl());
    await settle();
    assert.equal(events.filter(e => e.name === 'item_picked_up:lockpick').length, 1);
});

// m4: no successful note add may lose its event, on any route
test('m4: every successful note add produces exactly one event, on the world, viewer and take routes', async () => {
    for (const [label, run] of [
        ['world', async () => { handleObjectInteraction(worldNote()); await settle(); }],
        ['viewer, takeable', async () => { const mg = await openContainer([VIEW()]); await viewAndClose(mg, mg.contents[0]); }],
        ['viewer, takeable, setVariable', async () => { const mg = await openContainer([VIEW(SETVAR)]); await viewAndClose(mg, mg.contents[0]); }],
        ['viewer, takeable unset, setVariable', async () => { refuseIds.add('c1'); const mg = await openContainer([VIEW({ takeable: undefined, ...SETVAR })]); await viewAndClose(mg, mg.contents[0]); }],
        ['viewer, takeable, first add failed', async () => { const mg = await openContainer([VIEW()]); await viewAndClose(mg, mg.contents[0]); }],
        ['take, setVariable', async () => { const mg = await openContainer([{ type: 'notes', id: 't1', name: 'S', text: 'x', takeable: true, ...SETVAR }]); mg.handleInteractiveItem(mg.contents[0], slotEl()); await settle(); }],
    ]) {
        reset({ answers: label.includes('first add failed') ? ['refuse', 'ok'] : ['ok'] });
        await run();
        const adds = posts.length;
        // an unset-takeable note is read in place: the server would refuse it, so no add is sent
        if (label.includes('takeable unset')) assert.equal(adds, 0, `${label}: no doomed add`);
        else assert.ok(adds >= 1, `${label}: an add was sent`);
        assert.equal(notes().length, 1, `${label}: exactly one item_picked_up for the stored note`);
    }
});

// m3: a mapping on a note pickup that starts a conversation (test_npc_walk_in_out's shape)
test('m3: an item_picked_up:notes mapping that starts a conversation fires once, after the add', async () => {
    reset();
    const started = [];
    window.MinigameFramework.startMinigame = (...a) => started.push(a);
    const m = new NPCManager(dispatcher, null);
    m.npcs.set('inspector', { id: 'inspector', npcType: 'person', currentKnot: 'start' });
    m._setupEventMappings('inspector', [{ eventPattern: 'item_picked_up:notes', onceOnly: true, conversationMode: 'person-chat', targetKnot: 'arrival', cooldown: 0 }]);
    handleObjectInteraction(worldNote());
    {
        assert.equal(started.length, 0, 'nothing starts before the add has answered');
        await settle(900);
        assert.equal(started.length, 1, 'the conversation started once');
        assert.equal(notes().length, 1);
        assert.ok(order.indexOf('answered') < order.indexOf('event:item_picked_up:notes'));
        assert.ok(order.indexOf('reader-opened') < order.indexOf('event:item_picked_up:notes'), 'the reader opened first; the conversation closes it');
        await settle(900);
        assert.equal(started.length, 1, 'and only once');
    }
});

test('m3: the same mapping does not fire for a note whose add was refused', async () => {
    reset({ answers: ['refuse'] });
    const started = [];
    window.MinigameFramework.startMinigame = (...a) => started.push(a);
    const m = new NPCManager(dispatcher, null);
    m.npcs.set('inspector', { id: 'inspector', npcType: 'person', currentKnot: 'start' });
    m._setupEventMappings('inspector', [{ eventPattern: 'item_picked_up:notes', conversationMode: 'person-chat', targetKnot: 'arrival', cooldown: 0 }]);
    handleObjectInteraction(worldNote());
    await settle(900);
    assert.equal(started.length, 0, JSON.stringify(started.map(a=>a.slice(0,2))));
});

// ---- one read, one setVariable: the container owns the read for its own clicks ----

test('read once: a takeable container note emits its variable once (the container, not the hand-off too)', async () => {
    reset();
    const mg = await openContainer([VIEW(SETVAR)]);
    await viewAndClose(mg, mg.contents[0]);
    assert.equal(varEmits('rota_read'), 1);
});

test('read once: a non-takeable container note emits its variable once', async () => {
    reset();
    const mg = await openContainer([VIEW({ takeable: false, ...SETVAR })]);
    await viewAndClose(mg, mg.contents[0]);
    assert.equal(varEmits('rota_read'), 1);
});

test('read once: the same non-takeable container note read twice emits twice (no once-ever latch)', async () => {
    reset();
    for (let click = 1; click <= 2; click++) {
        const mg = await openContainer([VIEW({ takeable: false, ...SETVAR })]);
        await viewAndClose(mg, mg.contents[0]);
        assert.equal(varEmits('rota_read'), click, `click ${click}`);
    }
});

test('read once: a gameDisplay note with onRead emits once; with only onPickup it still emits once', async () => {
    for (const [label, extra] of [['onRead', SETVAR], ['onPickup', { onPickup: { setVariable: { rota_read: true } } }]]) {
        reset();
        const closers = [];
        window.gameDisplay = () => new Promise(res => closers.push(res));
        const mg = await openContainer([VIEW({ readDisplay: 'gameDisplay', takeable: false, ...extra })]);
        mg.handleInteractiveItem(mg.contents[0], slotEl());
        await settle();
        closers[0]?.();
        await settle(250);
        assert.equal(varEmits('rota_read'), 1, label);
        delete window.gameDisplay;
    }
});

test('read once: a non-takeable text_file in a container emits its onRead once', async () => {
    reset();
    const mg = await openContainer([{ type: 'text_file', id: 'tf1', name: 'readme.txt', text: 'hi', takeable: false, onRead: { setVariable: { txt_read: true } } }]);
    mg.handleInteractiveItem(mg.contents[0], slotEl());
    await settle();
    assert.equal(varEmits('txt_read'), 1);
});

test('read once: a takeable text_file in a container emits once (takeItem route)', async () => {
    reset();
    document.body.insertAdjacentHTML('beforeend', '<div id="inventory-container"><div id="inventory-container-slots"></div></div>');
    const mg = await openContainer([{ type: 'text_file', id: 'tf2', name: 'log.txt', text: 'hi', takeable: true, onRead: { setVariable: { txt2_read: true } } }]);
    mg.handleInteractiveItem(mg.contents[0], slotEl());
    await settle();
    assert.equal(varEmits('txt2_read'), 1);
});

test('a second one-per-type item in a container is never reported as added (lodge revolver)', async () => {
    reset();
    document.body.insertAdjacentHTML('beforeend', '<div id="inventory-container"><div id="inventory-container-slots"></div></div>');
    const takeOne = async (id) => {
        const mg = await openContainer([{ type: 'gadget', id, name: 'Gadget', takeable: true, onePerType: true }]);
        const said = [];
        mg.showMessage = (text) => said.push(text);
        await mg.takeItem(mg.contents[0], slotEl());
        await settle();
        return said;
    };
    assert.deepEqual(await takeOne('g_one'), ['Added Gadget to inventory']);
    assert.deepEqual(await takeOne('g_two'), []);
});

test('read once: a top-level minigameId item in a container emits its onRead once', async () => {
    reset();
    const mg = await openContainer([{ type: 'gadget', id: 'g1', name: 'Gadget', minigameId: 'some_game', takeable: false, ...SETVAR }]);
    mg.handleInteractiveItem(mg.contents[0], slotEl());
    await settle();
    assert.equal(varEmits('rota_read'), 1);
});

test('read once: Open from the desktop transfer dialog (openFileInPlace) still fires once, from interactions', async () => {
    reset();
    const mg = await openContainer([{ type: 'text_file', id: 'tf3', name: 'open.txt', text: 'hi', takeable: false, onRead: { setVariable: { open_read: true } } }]);
    mg.openFileInPlace(mg.contents[0]);
    await settle();
    assert.equal(varEmits('open_read'), 1);
});

test('read once: a world click on a non-takeable note fires on every click (twice for two)', async () => {
    reset();
    const s = worldNote({ takeable: false, ...SETVAR });
    handleObjectInteraction(s);
    handleObjectInteraction(s);
    await settle();
    assert.equal(varEmits('rota_read'), 2);
});
