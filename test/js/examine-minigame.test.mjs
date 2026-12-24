// Examine: inventory items with no action and text-only room objects open the
// examine view (sprite at 2x, name, observations, text); everything with an
// action keeps it (systems/examine.js, interactions.js).
// Run with: node --test test/js/examine-minigame.test.mjs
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
    npcManager: { getNPC: () => ({}) }
};

let src = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) src = src.split(`'${spec}'`).join(`'${url}'`);
const { handleObjectInteraction, examineHeldItem, examineTextFor, inventoryMenuFor } = await import(dataUrl(src));

function reset() { calls.length = 0; started.length = 0; alerts.length = 0; framework.currentMinigame = null; window.inventory.items = []; }
const roomSprite = (data) => ({ name: data.type, objectId: data.id, x: 0, y: 8, scenarioData: data,
    texture: { key: data.type }, frame: { name: '__BASE', cutWidth: 32, cutHeight: 24 } });
const invImg = (data) => {
    const img = { name: data.type, objectId: 'inventory_' + data.id, scenarioData: { ...data, takeable: false },
        src: `/break_escape/assets/objects/${data.type}.png`, naturalWidth: 32, naturalHeight: 32 };
    window.inventory.items.push(img);
    return img;
};

test('size: twice the room display scale, whole-number multiple, at least 4x', () => {
    assert.equal(examineScale(2.1875), 4);          // 1400px window, canvas 640 wide, camera zoom 1
    assert.equal(examineScale(3), 6);
    assert.equal(examineScale(2.8), 6);             // 5.6 rounds to 6
    assert.equal(examineScale(1), 4);               // minimum 4x
    assert.equal(examineScale(undefined), 4);
    assert.equal(examineScale(0), 4);
    assert.deepEqual(examineDisplaySize(32, 24, 3), { width: 192, height: 144, scale: 6 });
    assert.deepEqual(examineDisplaySize(22, 20, 2.1875), { width: 88, height: 80, scale: 4 });
    assert.deepEqual(examineDisplaySize(15.6, '7', 1), { width: 64, height: 28, scale: 4 });
    assert.deepEqual(examineDisplaySize(undefined, null, 3), { width: 0, height: 0, scale: 6 });
});

test('room display scale: canvas CSS width over game width, times camera zoom', () => {
    const scene = (cssW, w, zoom) => ({ sys: { game: { canvas: { width: w, getBoundingClientRect: () => ({ width: cssW }) } } },
        cameras: { main: { zoom } } });
    assert.equal(roomDisplayScale(scene(1400, 640, 1)), 2.1875);
    assert.equal(roomDisplayScale(scene(640, 320, 1.5)), 3);
    assert.equal(roomDisplayScale(null), 1);
});

test('image source: inventory <img> uses its own file and natural size', () => {
    const s = examineImageSource({ src: '/x/mug.png', naturalWidth: 16, naturalHeight: 20 });
    assert.deepEqual(s, { src: '/x/mug.png', width: 16, height: 20 });
});

test('image source: room sprite reads its current frame', () => {
    const textures = { getBase64: (key, frame) => `data:${key}:${frame}` };
    const s = examineImageSource({ texture: { key: 'mug' }, frame: { name: '__BASE', cutWidth: 30, cutHeight: 22 } }, { textures });
    assert.deepEqual(s, { src: 'data:mug:__BASE', width: 30, height: 22 });
});

test('routing: a no-action inventory item opens examine', () => {
    reset();
    handleObjectInteraction(invImg({ type: 'pin-cracker', id: 'tool', name: 'Odd Device', observations: 'Matte casing.' }));
    assert.equal(started.length, 1);
    assert.equal(started[0][0], 'examine');
    assert.equal(started[0][1].itemName, 'Odd Device');
    assert.equal(started[0][1].observations, 'Matte casing.');
    assert.equal(started[0][1].imageWidth, 32);
    assert.equal(calls.filter(c => c[0] === 'gameAlert').length, 0);
});

test('routing: an inventory item with no text still opens examine', () => {
    reset();
    handleObjectInteraction(invImg({ type: 'mug', id: 'mug1', name: 'Mug' }));
    assert.equal(started[0]?.[0], 'examine');
});

test('routing: an action item keeps its action (phone, notepad, readable lanyard, lockpick, key)', () => {
    reset();
    handleObjectInteraction(invImg({ type: 'phone', id: 'p', name: 'Phone', npcIds: ['ghost'], phoneId: 'g' }));
    assert.equal(started[0]?.[0], 'phone-chat');

    reset();
    handleObjectInteraction(invImg({ type: 'notepad', id: 'n', name: 'Notepad' }));
    assert.deepEqual(started, []);
    assert.equal(calls.some(c => c[0] === 'notes'), true);

    reset();
    handleObjectInteraction(invImg({ type: 'lanyard', id: 'l', name: 'Lanyard', readable: true, readDisplay: 'gameDisplay',
        addToNotes: false, text: 'ST. CATHERINE\'S', observations: 'Green ribbon.' }));
    assert.deepEqual(started, []);
    assert.deepEqual(calls.filter(c => c[0] === 'gameDisplay').map(c => c[1]), ['Lanyard']);

    reset();
    handleObjectInteraction(invImg({ type: 'lockpick', id: 'lp', name: 'Lockpick Set' }));
    assert.deepEqual(started, []);
    assert.equal(calls.some(c => c[0] === 'gameAlert'), true);

    reset();
    handleObjectInteraction(invImg({ type: 'key_ring', id: 'k', name: 'Office Key', observations: 'Brass.' }));
    assert.deepEqual(started, []);
    assert.equal(calls.some(c => c[0] === 'gameAlert'), true);
});

test('routing: a text-only room object opens examine (sis01 cold coffee)', () => {
    reset();
    handleObjectInteraction(roomSprite({ type: 'dirty_mugs', id: 'itsec_cold_coffee', name: 'Cold Coffee', takeable: false,
        observations: 'Three mugs of cold coffee on the workbench.' }));
    assert.equal(started[0]?.[0], 'examine');
    assert.equal(started[0][1].itemId, 'itsec_cold_coffee');
    assert.equal(started[0][1].imageWidth, 32);
    assert.equal(started[0][1].imageHeight, 24);
    assert.equal(calls.filter(c => c[0] === 'gameAlert').length, 0);
});

test('routing: a takeable room object is picked up, not examined', () => {
    reset();
    handleObjectInteraction(roomSprite({ type: 'mug', id: 'mug2', name: 'Mug', takeable: true, observations: 'A mug.' }));
    assert.deepEqual(started, []);
    assert.deepEqual(calls.filter(c => c[0] === 'addToInventory'), [['addToInventory', 'mug2']]);
});

test('routing: room objects with their own display keep it', () => {
    reset();
    handleObjectInteraction(roomSprite({ type: 'sign', id: 's1', name: 'Plaque', takeable: false,
        observations: 'Brass.', observationDisplay: 'gameDisplay' }));
    assert.deepEqual(started, []);
    assert.deepEqual(calls.filter(c => c[0] === 'gameDisplay').map(c => c[1]), ['Plaque']);

    reset();
    handleObjectInteraction(roomSprite({ type: 'notice', id: 's2', name: 'Notice', takeable: false, readable: true,
        text: 'Wash your hands.' }));
    assert.deepEqual(started, []);

    reset();
    handleObjectInteraction(roomSprite({ type: 'safe', id: 's3', name: 'Safe', takeable: false, locked: true,
        lockType: 'pin', observations: 'Heavy.' }));
    assert.deepEqual(started, []);
    assert.deepEqual(calls.filter(c => c[0] === 'handleUnlock'), [['handleUnlock', 's3']]);
});

test('routing: a room object with no text at all keeps the plain notification', () => {
    reset();
    handleObjectInteraction(roomSprite({ type: 'plant', id: 'p1', name: 'Plant', takeable: false }));
    assert.deepEqual(started, []);
});

test('shouldExamine rules', () => {
    assert.equal(shouldExamine({ takeable: false, observations: 'x' }, { resolvedObservations: 'x' }), true);
    assert.equal(shouldExamine({ takeable: false, text: 'x' }, { resolvedText: 'x' }), true);
    assert.equal(shouldExamine({ takeable: true, observations: 'x' }, { resolvedObservations: 'x' }), false);
    assert.equal(shouldExamine({ takeable: false, onInteract: {} }, { resolvedObservations: 'x' }), false);
    assert.equal(shouldExamine({ type: 'key' }, { inInventory: true }), true);
    assert.equal(shouldExamine({ type: 'key_ring' }, { inInventory: true }), false);
    assert.equal(shouldExamine({ readable: true, text: 'x' }, { inInventory: true, resolvedText: 'x' }), false);
    assert.equal(shouldExamine({ type: 'mug' }, { inInventory: true }), true);
});

test('a forced (disableClose) minigame is never replaced by examine', () => {
    reset();
    framework.currentMinigame = { params: { disableClose: true } };
    assert.equal(startExamine({ scenarioData: { name: 'Mug' }, src: '/m.png' }, {}, { framework }), false);
    assert.deepEqual(started, []);
    framework.currentMinigame = null;
});

test('routing: a single key clicked in the inventory opens examine, not "Already in inventory"', () => {
    reset();
    // A held single key keeps takeable: true in its inventory copy, which used to re-run pickup
    const key = { name: 'key', objectId: 'inventory_office_key', src: '/break_escape/assets/objects/key.png',
        naturalWidth: 16, naturalHeight: 16,
        scenarioData: { type: 'key', id: 'office_key', name: 'Office Key', takeable: true, observations: 'A brass key.' } };
    window.inventory.items.push(key);
    handleObjectInteraction(key);
    assert.equal(started[0]?.[0], 'examine');
    assert.equal(started[0][1].observations, 'A brass key.');
    assert.equal(calls.some(c => c[0] === 'addToInventory'), false);
});

// Code review R1 m12: the requiresItem refusal branch really runs (not a source match).
test('a requiresItem object clicked without the item: one toast with the variant text, for its by-length duration, and no actions', () => {
    reset();
    const words = (n) => Array.from({ length: n }, () => 'word').join(' ');
    const pc = roomSprite({ id: 'staff_pc', type: 'pc', name: 'Staff PC', takeable: false,
        requiresItem: 'keylogger', requiresItemHint: 'Collect the keylogger first.',
        requiresItemHintVariants: [{ condition: 'globalVars.staff_pc_screen_locked', value: words(30) }],
        triggerOnInteract: [{ type: 'set_global', key: 'planted', value: true }] });
    window.gameState.globalVariables = { staff_pc_screen_locked: true };
    try {
        handleObjectInteraction(pc);
        assert.deepEqual(alerts, [[words(30), 'info', '', 9000, { whole: true }]]);
        assert.equal(calls.some(c => c[0] === 'applyActions'), false);
        // no variant holds: the base hint, at the minimum duration
        window.gameState.globalVariables = {};
        alerts.length = 0;
        handleObjectInteraction(pc);
        assert.deepEqual(alerts, [['Collect the keylogger first.', 'info', '', 6000, { whole: true }]]);
        // with the item in hand the actions fire and nothing is refused
        alerts.length = 0;
        window.inventory.items.push({ scenarioData: { id: 'kl_1', type: 'keylogger', name: 'Keylogger' } });
        handleObjectInteraction(pc);
        assert.deepEqual(alerts, []);
        assert.deepEqual(calls.filter(c => c[0] === 'applyActions'), [['applyActions', 1]]);
    } finally {
        window.gameState.globalVariables = {};
    }
});

// Feedback plan, section 5: "Examine" in the inventory click menu shows what a click on
// the item showed before the menu (the chain's own text, through examineTextFor).
test('examineHeldItem: a droppable device opens the examine view with the text a plain click gives', () => {
    const device = { type: 'usb', id: 'kit_deviceB', name: 'BadUSB', sprite: 'icon_deviceB',
        observations: 'A USB stick that types.', observationVariants: [{ condition: 'globalVars.seen', value: 'Seen before.' }] };

    // Before the menu: the same item without droppable, clicked
    reset();
    handleObjectInteraction(invImg(device));
    const viaClick = started[0];
    assert.equal(viaClick?.[0], 'examine');

    reset();
    const held = invImg({ ...device, droppable: true });
    assert.equal(examineHeldItem(held), true);
    assert.equal(started[0]?.[0], 'examine');
    assert.deepEqual(started[0][1], viaClick[1]);
    assert.equal(started[0][1].observations, 'A USB stick that types.');

    // Variants resolve the same way
    window.gameState.globalVariables = { seen: true };
    try {
        assert.equal(examineTextFor(held).observations, 'Seen before.');
        reset();
        examineHeldItem(invImg({ ...device, droppable: true }));
        assert.equal(started[0][1].observations, 'Seen before.');
    } finally {
        window.gameState.globalVariables = {};
    }
});

test('examineHeldItem: without the examine view, the observation is shown as the chain shows it', () => {
    reset();
    const scenes = framework.registeredScenes;
    framework.registeredScenes = {};
    try {
        assert.equal(examineHeldItem(invImg({ type: 'usb', id: 'u', name: 'BadUSB', droppable: true, observations: 'Types.' })), true);
        assert.deepEqual(started, []);
        assert.equal(alerts.length, 1);
        assert.ok(alerts[0][0] === 'Types.', 'plain observation, no label: ' + alerts[0][0]);
    } finally {
        framework.registeredScenes = scenes;
    }
    assert.equal(examineHeldItem(null), false);
});

test('a droppable held item clicked through the chain (not the tray) still drops, never examines', () => {
    reset();
    const held = invImg({ type: 'usb', id: 'kit_usb', name: 'Storage stick', droppable: true, observations: 'x' });
    // The chain's drop branch runs dropInventoryItem; with no scene it logs and returns.
    handleObjectInteraction(held);
    assert.deepEqual(started, []);
    // and its menu, exported from interactions.js, is the drop menu
    assert.deepEqual(inventoryMenuFor(held, { dropBlocked: null }).map(e => e.label), ['Drop here', 'Examine']);
});

// Capture log code review R1 m2: an item filed in a holder (storeIn) is never also added to the
// Notepad, in either readable branch that adds a note, whatever addToNotes says.
test('a storeIn item read in place or as a note is not added to the Notepad', () => {
    const added = [];
    const notesArgs = [];
    const addNote = window.addNote;
    const startNotes = window.startNotesMinigame;
    window.addNote = (title) => { added.push(title); return true; };
    window.startNotesMinigame = (...a) => notesArgs.push(a);
    try {
        reset();
        handleObjectInteraction(invImg({ type: 'lanyard', id: 'l1', name: 'Filed panel', readable: true, readDisplay: 'gameDisplay',
            addToNotes: true, storeIn: 'capture_log', text: 'Seen.' }));
        assert.deepEqual(calls.filter(c => c[0] === 'gameDisplay').map(c => c[1]), ['Filed panel'], 'still shown');
        assert.deepEqual(added, []);

        reset();
        handleObjectInteraction(invImg({ type: 'lanyard', id: 'l2', name: 'Panel', readable: true, readDisplay: 'gameDisplay', text: 'Seen.' }));
        assert.deepEqual(added, ['Panel'], 'an unfiled one is still added');

        added.length = 0;
        reset();
        handleObjectInteraction(roomSprite({ type: 'notice', id: 'n1', name: 'Filed notice', takeable: false, readable: true,
            storeIn: 'capture_log', text: 'Wash your hands.' }));
        assert.deepEqual(added, []);
        handleObjectInteraction(roomSprite({ type: 'notice', id: 'n2', name: 'Notice', takeable: false, readable: true, text: 'Wash your hands.' }));
        assert.deepEqual(added, ['Notice']);

        reset();
        handleObjectInteraction(invImg({ type: 'notes', id: 'nt1', name: 'Filed note', readable: true, storeIn: 'capture_log', text: 'x' }));
        assert.equal(notesArgs.at(-1)?.[5], false, 'the notes page opens without adding to the Notepad');
        handleObjectInteraction(invImg({ type: 'notes', id: 'nt2', name: 'Note', readable: true, text: 'x' }));
        assert.notEqual(notesArgs.at(-1)?.[5], false);
    } finally {
        window.addNote = addNote;
        window.startNotesMinigame = startNotes;
    }
});

test('read in place: hostile name, observations and text are escaped once (five characters), dashes shown before the escape', () => {
    reset();
    displays.length = 0;
    const HOSTILE = `<img src=x onerror="x()"> & "q" 's' -- end`;
    handleObjectInteraction(invImg({ type: 'lanyard', id: 'h', name: HOSTILE, readable: true, readDisplay: 'gameDisplay',
        addToNotes: false, text: HOSTILE, observations: 'Seen: ' + HOSTILE }));
    assert.equal(displays.length, 1);
    const [msg, title, opts] = displays[0];
    const ESC = '&lt;img src=x onerror=&quot;x()&quot;&gt; &amp; &quot;q&quot; &#39;s&#39; – end';
    assert.deepEqual(opts, { html: true });
    assert.equal(title, ESC);
    assert.equal(msg, `<em>Seen: ${ESC}</em>\n\n${ESC}`);
});

test('read in place: a hostile observation identical to the text is escaped and shown once', () => {
    reset();
    displays.length = 0;
    const HOSTILE = `<img src=x onerror="x()"> & "q" 's' -- end`;
    handleObjectInteraction(invImg({ type: 'lanyard', id: 'h2', name: 'Plain', readable: true, readDisplay: 'gameDisplay',
        addToNotes: false, text: HOSTILE, observations: HOSTILE }));
    assert.equal(displays.length, 1);
    const ESC = '&lt;img src=x onerror=&quot;x()&quot;&gt; &amp; &quot;q&quot; &#39;s&#39; – end';
    assert.equal(displays[0][0], ESC);
});

// The examine panel itself: load ExamineMinigame with a stub base class and a fake container.
const panelDir = mkdtempSync(join(tmpdir(), 'examine-panel-'));
writeFileSync(join(panelDir, 'same-toast-text.mjs'), readFileSync(join(js, 'utils/same-toast-text.js'), 'utf8'));
writeFileSync(join(panelDir, 'notice-style.mjs'), readFileSync(join(js, 'systems/notice-style.js'), 'utf8'));
writeFileSync(join(panelDir, 'scroll-cue.mjs'), readFileSync(join(js, 'utils/scroll-cue.js'), 'utf8'));
writeFileSync(join(panelDir, 'panel.mjs'), readFileSync(join(js, 'minigames/examine/examine-minigame.js'), 'utf8')
    .split("'../framework/base-minigame.js'").join(`'${dataUrl('export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; this.gameContainer = { innerHTML: "", querySelector: () => null }; } init() {} }')}'`)
    .split("'../../utils/display-dashes.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/display-dashes.js'), 'utf8'))}'`)
    .split("'../../systems/examine.js'").join(`'${dataUrl('export const examineDisplaySize = () => ({});')}'`)
    .split("'../../utils/escape-html.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/escape-html.js'), 'utf8'))}'`)
    .split("'../../utils/same-toast-text.js'").join(`'${pathToFileURL(join(panelDir, 'same-toast-text.mjs')).href}'`)
    .split("'../../systems/notice-style.js'").join(`'${pathToFileURL(join(panelDir, 'notice-style.mjs')).href}'`)
    .split("'../../utils/scroll-cue.js'").join(`'${pathToFileURL(join(panelDir, 'scroll-cue.mjs')).href}'`));
const { ExamineMinigame } = await import(pathToFileURL(join(panelDir, 'panel.mjs')).href);
function panelHtml(params) {
    const m = new ExamineMinigame({ classList: { add() {} } }, params);
    m.init();
    return m.gameContainer.innerHTML;
}

test('examine panel: an observation identical to the text shows once, escaped', () => {
    const HOSTILE = '<b>Seen</b> & "q"';
    const html = panelHtml({ itemName: 'Slip', observations: HOSTILE, text: ' ' + HOSTILE + ' ' });
    assert.ok(!html.includes('examine-observations'), 'no observations paragraph: ' + html);
    assert.ok(html.split('&lt;b&gt;Seen&lt;/b&gt;').length === 2, 'shown once: ' + html);
    assert.ok(!html.includes('<b>'), 'escaped');
    assert.ok(html.includes('class="examine-text"'), 'text kept');
});

test('examine panel: a different observation, or text-less, still shows', () => {
    const a = panelHtml({ itemName: 'Slip', observations: 'A note.', text: 'The text.' });
    assert.ok(a.includes('examine-observations') && a.includes('A note.') && a.includes('The text.'), 'both: ' + a);
    const b = panelHtml({ itemName: 'Slip', observations: 'A note.' });
    assert.ok(b.includes('examine-observations') && !b.includes('examine-text'), 'observation only: ' + b);
});

test('examine panel: text with a missing or null observation shows the text and no observations paragraph', () => {
    for (const obs of [undefined, null, '']) {
        const h = panelHtml({ itemName: 'Slip', observations: obs, text: 'The text.' });
        assert.ok(h.includes('class="examine-text"') && h.includes('The text.'), 'text kept for ' + obs + ': ' + h);
        assert.ok(!h.includes('examine-observations'), 'no observations paragraph for ' + obs + ': ' + h);
    }
});

test('sameToastText: the util and the interactions.js copy have the same body', () => {
    const body = (file) => {
        const m = readFileSync(join(js, file), 'utf8').match(/function sameToastText\s*\([^)]*\)\s*\{([\s\S]*?)\n\}/);
        assert.ok(m, 'sameToastText found in ' + file);
        return m[1].replace(/\s+/g, ' ').trim();
    };
    const a = body('utils/same-toast-text.js');
    const b = body('systems/interactions.js');
    assert.ok(a.includes('trim'), 'extracted body is not empty: ' + a);
    assert.ok(a === b, 'bodies differ:\n' + a + '\n' + b);
});

test('phone body text is 24px GNF, the conversation dialogue size; the name stays 16px Press Start 2P', () => {
    const src = readFileSync(join(here, '../../public/break_escape/css/examine-minigame.css'), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '');
    const size = (block, sel) => {
        const m = block.match(new RegExp(`${sel.replace(/\./g, '\\.')}[^{}]*\\{[^}]*font-size:\\s*(\\d+)px`));
        return m ? Number(m[1]) : null;
    };
    const at = src.indexOf('@media (max-width: 600px)');
    assert.ok(at > 0, 'a phone block exists');
    const desktop = src.slice(0, at), phone = src.slice(at);
    // 24 at every width (base rules), so desktop and phone landscape match phone portrait
    assert.ok(size(desktop, '.examine-text') === 24, 'examine text is 24 at desktop and landscape widths');
    assert.ok(size(desktop, '.examine-observations') === 24, 'examine observations are 24 at desktop and landscape widths');
    assert.ok(size(phone, '.examine-text') === null, 'the phone block does not need to restate the body size');
    assert.ok(/\.examine-text\s*\{[^}]*line-height:\s*36px/.test(desktop), 'examine text line height is a whole 36px');
    assert.ok(/\.examine-observations\s*\{[^}]*line-height:\s*36px/.test(desktop), 'examine observations line height is a whole 36px');
    // every rule in every block (a short-landscape @media before the 600px block included): the
    // two body classes never take a size other than 24, and no block sizes them differently
    for (const sel of ['examine-text', 'examine-observations']) {
        const sizes = [...src.matchAll(new RegExp(`[^{}]*\\.${sel}\\b[^{}]*\\{([^{}]*)\\}`, 'g'))]
            .map((r) => (r[1].match(/font-size:\s*([^;]+)/) || [])[1]).filter(Boolean).map((x) => x.trim());
        assert.ok(sizes.length === 1 && sizes[0] === '24px', `.${sel} font-size across all rules: ${sizes.join(' | ')}`);
    }
    assert.equal(size(phone, '.examine-name'), 16);
    assert.match(desktop, /\.examine-name\s*\{[^}]*Press Start 2P/);
    assert.doesNotMatch(src, /\.examine-(text|observations)[^{}]*\{[^}]*font-family/, 'body text inherits GNF');
    assert.doesNotMatch(src, /font-style:\s*italic/, 'GNF has no italic');
});

test('routing: a click that starts a scripted call raises no examine view in front of it (m10 duty handset)', () => {
    reset();
    const handset = { type: 'aes_emergency_phone1', id: 'duty_handset', name: 'Duty Handset', takeable: false,
        observations: 'The desk phone. Ringing.' };
    // The object_interacted mapping starts the call: the manager reports one starting afterwards
    let starting = false;
    window.npcManager = { getNPC: () => ({}), scriptedConversationActive: () => starting };
    window.eventDispatcher = { emit: (name) => { if (name === 'object_interacted') starting = true; } };
    handleObjectInteraction(roomSprite(handset));
    assert.deepEqual(started, [], 'no examine over the call');
    assert.equal(calls.filter(c => c[0] === 'gameAlert').length, 0, 'no toast over the call');

    // Nothing starts (the call is over): the same object is examined as before
    reset();
    starting = false;
    window.eventDispatcher = { emit: () => {} };
    handleObjectInteraction(roomSprite({ ...handset, observations: 'The desk phone. Quiet now.' }));
    assert.equal(started[0]?.[0], 'examine');

    // A call already starting before the click is not this click's doing: examine still opens
    reset();
    starting = true;
    handleObjectInteraction(roomSprite(handset));
    assert.equal(started[0]?.[0], 'examine');

    delete window.eventDispatcher;
    window.npcManager = { getNPC: () => ({}) };
});

// MCI slice J (item e, M1): the server sends routeHeld: true (never routeFacts); the examine line switches on that flag
// or on the in-memory id set a claim answer fills. A tray copy never switches.
test('examineTextFor: a routeHeld object reads the held line; an unflagged one, a tray copy and one with variants keep theirs', () => {
    const data = { type: 'notes', id: 'route_obj', name: 'Bag', takeable: false, observations: 'A bag. It may show what someone carries.', text: 'Contents.' };
    try {
        assert.equal(examineTextFor(roomSprite(data)).observations, data.observations, 'not held');
        const held = examineTextFor(roomSprite({ ...data, routeHeld: true }));
        assert.equal(held.observations, "Nothing here you don't already have.");
        assert.equal(held.text, 'Contents.', 'text is untouched');
        assert.equal(examineTextFor(invImg({ ...data, routeHeld: true }), { inHand: true }).observations, data.observations, 'tray copy keeps its own text');
        // a claim answer's ids, held in memory only
        window.routeHeldIds = new Set(['route_obj']);
        assert.equal(examineTextFor(roomSprite(data)).observations, "Nothing here you don't already have.", 'id set switches it');
        assert.equal(examineTextFor(invImg(data), { inHand: true }).observations, data.observations, 'tray copy ignores the id set');
        const withVariants = { ...data, routeHeld: true, observationVariants: [{ value: 'Variant wins.' }] };
        assert.equal(examineTextFor(roomSprite(withVariants)).observations, 'Variant wins.', 'authored variants beat the held line');
        window.deductionStrings = { routeHeld: 'Already have it all.' };
        assert.equal(examineTextFor(roomSprite({ ...data, routeHeld: true })).observations, 'Already have it all.', 'overridable key');
    } finally { delete window.routeHeldIds; delete window.deductionStrings; reset(); }
});
