// Found notes are drawn as a loose sheet, never with notes5 (the Notepad's picture, with the word
// "Notes" on it): systems/found-note-sprite.js, and each surface that turns an item into a picture.
// rooms.js needs Phaser, so its functions are sliced out of the source and run with stubs;
// inventory.js is copied with its heavy imports stubbed. Everything else is imported as it is.
// Run with: node test/js/found-note-sprite.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const real = (p) => import(pathToFileURL(join(js, p)).href);

const PAPER = 'found_note_paper', AGED = 'found_note_aged';
const paperNote = (extra = {}) => ({ type: 'notes5', id: 'paper', name: 'Paper note', takeable: true, readable: true, text: 'Milk.', ...extra });
const agedNote = (extra = {}) => paperNote({ id: 'aged', name: 'Aged note', noticeStyle: 'aged', ...extra });

// ── stubs for inventory.js (the same slice as inventory-restore-sprite-image.test.mjs) ──
const dir = mkdtempSync(join(tmpdir(), 'found-note-'));
const stub = (out, code) => writeFileSync(join(dir, out), code);
stub('rooms-stub.mjs', 'export const rooms = {};');
stub('ink-stub.mjs', 'export default class InkEngine {}');
stub('config-stub.mjs', "export const CSRF_TOKEN = 'x';");
stub('info-label-stub.mjs', 'export function setHudLabel() {} export function clearHudLabel() {}');
const copy = (src, out, rewrites = []) => {
    let code = readFileSync(join(js, src), 'utf8');
    for (const [a, b] of rewrites) code = code.replace(a, b);
    stub(out, code);
    return pathToFileURL(join(dir, out)).href;
};
copy('systems/forced-minigame-guard.js', 'forced-minigame-guard.mjs');
copy('systems/consumables.js', 'consumables.mjs');
const inventoryUrl = copy('systems/inventory.js', 'inventory.mjs', [
    ["'../core/rooms.js'", "'./rooms-stub.mjs'"],
    ["'./ink/ink-engine.js'", "'./ink-stub.mjs'"],
    ["'../config.js'", "'./config-stub.mjs'"],
    ["'../ui/info-label.js'", "'./info-label-stub.mjs'"],
    ["'./forced-minigame-guard.js'", "'./forced-minigame-guard.mjs'"],
    ["'./consumables.js'", "'./consumables.mjs'"],
]);

const el = (tag) => {
    const node = {
        tag, style: {}, dataset: {}, children: [], listeners: {}, attrs: {},
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        appendChild(c) { node.children.push(c); return c; },
        addEventListener(type, fn) { (node.listeners[type] ||= []).push(fn); },
        setAttribute(k, v) { node.attrs[k] = v; },
        getAttribute: k => node.attrs[k],
        removeAttribute(k) { delete node.attrs[k]; },
        querySelector: () => null, querySelectorAll: () => [], remove() {},
    };
    return node;
};
const tray = el('div');
globalThis.window = {};
globalThis.document = {
    getElementById: id => (id === 'inventory-container' ? tray : null),
    createElement: el, querySelector: () => null, querySelectorAll: () => [],
};
globalThis.fetch = async () => ({ status: 200, json: async () => ({ success: true }) });

const helper = await real('systems/found-note-sprite.js');
const { foundNotePictureKey, foundNoteStyle, slotFitOffset, isFoundNotePicture, FOUND_NOTE_PICTURES } = helper;
const inventory = await import(inventoryUrl);
const { inventoryImageKey, trayImageKey, addToInventory, processInitialInventoryItems, notepadItemData } = inventory;

function reset(scenario = {}) {
    tray.children.length = 0;
    Object.assign(window, {
        breakEscapeConfig: { gameId: 1 },
        lockRef: item => item?.opens_lock || item?.key_id || null,
        inventory: { items: [], _initialItemsProcessed: false },
        gameState: { notes: [], globalVariables: {} },
        gameScenario: scenario,
        addNote: () => null,
        eventDispatcher: { on() {}, emit() {} },
    });
}
const settle = () => new Promise(r => setTimeout(r, 20));
const trayImages = () => tray.children.flatMap(slot => slot.children.filter(c => c.tag === 'img'))
    .map(img => [img.alt, img.src.split('/').pop()]);

// ── the helper ──
test('notes5 becomes the sheet for its style: object, then scenario, then paper', () => {
    const key = (data, scenario) => foundNotePictureKey('notes5', data, scenario);
    assert.equal(key(paperNote(), {}), PAPER);
    assert.equal(key(paperNote({ noticeStyle: 'paper' }), { noticeStyle: 'aged' }), PAPER, 'the object wins');
    assert.equal(key(agedNote(), { noticeStyle: 'paper' }), AGED);
    assert.equal(key(paperNote(), { noticeStyle: 'aged' }), AGED, 'the scenario default');
    for (const style of ['notepad', 'panel']) {
        assert.equal(key(paperNote({ noticeStyle: style }), {}), PAPER, style);
        assert.equal(key(paperNote({ noticeStyle: style }), { noticeStyle: 'aged' }), PAPER, `${style} on the object`);
        assert.equal(key(paperNote(), { noticeStyle: style }), PAPER, `${style} on the scenario`);
    }
    assert.equal(key(null, null), PAPER, 'a map decoration with no data');
});

test('the Notepad keeps notes5, and every other key is unchanged', () => {
    assert.equal(foundNotePictureKey('notes5', notepadItemData(), { noticeStyle: 'aged' }), 'notes5');
    for (const key of ['notes', 'notes1', 'notes50', 'NOTES5', 'usb', 'text_file', '', undefined, null]) {
        assert.equal(foundNotePictureKey(key, paperNote(), {}), key);
    }
});

test('a hostile noticeStyle gives paper, and only ever one of the two sheets', () => {
    const hostile = ['__proto__', 'constructor', 'toString', 'AGED ', { toString: () => 'aged' }, ['aged'],
        'aged'.repeat(100000), '<img src=x onerror=alert(1)>', '../aged', 42, true];
    for (const value of hostile) {
        const data = paperNote({ noticeStyle: value });
        const key = foundNotePictureKey('notes5', data, {});
        assert.ok(Object.values(FOUND_NOTE_PICTURES).includes(key), String(value).slice(0, 30));
        // 'AGED ' may be read as aged if the style rule trims; anything else must not be
        if (value !== 'AGED ') assert.equal(foundNoteStyle(data, {}), 'paper', String(value).slice(0, 30));
        assert.ok(Object.values(FOUND_NOTE_PICTURES).includes(foundNotePictureKey('notes5', paperNote(), { noticeStyle: value })));
    }
});

test('a swapped picture is centred on the slot and stands on its foot', () => {
    assert.deepEqual(slotFitOffset(25, 32, 19, 24), { dx: 3, dy: 8 });
    assert.deepEqual(slotFitOffset(10, 10, 19, 24), { dx: 0, dy: 0 });
});

test('both sheet pictures exist and are preloaded', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    for (const key of Object.values(FOUND_NOTE_PICTURES)) {
        assert.ok(existsSync(join(js, '../assets/objects', `${key}.png`)), key);
        assert.ok(game.includes(`this.load.image('${key}', 'objects/${key}.png')`), `${key} preloaded`);
    }
});

// ── room sprites (core/rooms.js, sliced) ──
const roomsSrc = readFileSync(join(js, 'core/rooms.js'), 'utf8');
const fn = (name) => {
    const s = roomsSrc.indexOf(`function ${name}(`), e = roomsSrc.indexOf('\n}\n', s);
    assert.ok(s > 0 && e > s, `could not find ${name}`);
    return roomsSrc.slice(s, e + 3);
};
function sprite(x, y, key) {
    const size = (k) => (k === 'notes5' ? [25, 32] : [19, 24]);
    const [width, height] = size(key);
    return {
        x, y, width, height, texture: { key },
        setTexture(k) { this.texture.key = k; }, setPosition(nx, ny) { this.x = nx; this.y = ny; }, setOrigin() {},
    };
}
function buildRooms() {
    const handlers = new Map();
    const gameRef = {
        add: { sprite },
        textures: { exists: () => true, get: () => null },
        load: { image() {}, once() {}, start() {} },
    };
    const rooms = { r: { objects: {} } };
    window.eventDispatcher = { on: (ev, f) => handlers.set(ev, f), emit() {} };
    const resolveObjectField = (data, field, fallback) => {
        for (const v of data[`${field}Variants`] || []) {
            if (window.gameState.globalVariables[/globalVars\.(\w+)/.exec(v.condition)[1]]) return v.value;
        }
        return data[field] ?? fallback;
    };
    const decorStart = roomsSrc.indexOf("// A map's own notes5 left as decoration");
    const decorEnd = roomsSrc.indexOf('// Animated prop (candle flames)', decorStart);
    assert.ok(decorStart > 0 && decorEnd > decorStart);
    const code = [
        fn('notePicture'), fn('fitSwappedToSlot'), fn('createSpriteFromMatch'), fn('createSpriteAtRandomPosition'),
        fn('loadedPictureKey'), fn('applyLoadTimeVariantTexture'), fn('registerSpriteVariantListeners'),
        `function decor(imageName, obj, position) { ${roomsSrc.slice(decorStart, decorEnd)} return sprite; }`,
    ].join('\n');
    const stubs = {
        gameRef, rooms, resolveObjectField, foundNotePictureKey, slotFitOffset, isFoundNotePicture, TILE_SIZE: 32,
        getImageNameFromObjectWithMap: (tiled) => tiled.image,
        applyTiledProperties() {}, applyScenarioProperties: (s, obj) => { s.scenarioData = obj; s.objectId = obj.id; rooms.r.objects[obj.id] = s; },
        roomPixelSize: () => ({ width: 320, height: 320 }), placeRandom: () => Math.random,
        pickSpot: () => ({ x: 100, y: 100, attempts: 1 }), isPositionOverlapping: () => false,
    };
    const fns = new Function(...Object.keys(stubs),
        `${code}; return { createSpriteFromMatch, createSpriteAtRandomPosition, registerSpriteVariantListeners, decor };`)(...Object.values(stubs));
    return { ...fns, handlers };
}
const at = { x: 0, y: 0 };
const slot = (image) => ({ image, x: 40, y: 100, width: 25, height: 32 });

test('a matched map slot: the sheet, standing on the foot of the notes5 slot', () => {
    reset();
    const rooms = buildRooms();
    for (const [data, key] of [[paperNote(), PAPER], [agedNote(), AGED], [paperNote({ type: 'notes' }), PAPER]]) {
        const s = rooms.createSpriteFromMatch(slot('notes5'), data, at, 'r', 0, {});
        assert.equal(s.texture.key, key);
        assert.equal(s.variantBaseKey, key);
        assert.deepEqual([s.x, s.y + s.height], [43, 100], 'centred, same base line');
    }
    assert.equal(rooms.createSpriteFromMatch(slot('notes1'), paperNote({ type: 'notes' }), at, 'r', 0, {}).texture.key, 'notes1');
    const own = rooms.createSpriteFromMatch(slot('notes5'), { type: 'usb', id: 'u', sprite: 'usb' }, at, 'r', 0, {});
    assert.equal(own.texture.key, 'usb');
    assert.deepEqual([own.x, own.y], [40, 68], 'an object with its own sprite is not moved on the slot');
});

test('a random position: the sheet, for a type or a sprite of notes5', () => {
    reset();
    const rooms = buildRooms();
    assert.equal(rooms.createSpriteAtRandomPosition(paperNote(), at, 'r', 0, {}).texture.key, PAPER);
    assert.equal(rooms.createSpriteAtRandomPosition(agedNote({ type: 'notes', sprite: 'notes5' }), at, 'r', 0, {}).texture.key, AGED);
});

test('spriteVariants: a variant of notes5 is swapped too, and swaps back', () => {
    reset();
    const rooms = buildRooms();
    const data = paperNote({ type: 'notes', sprite: 'notes1', spriteVariants: [{ condition: 'globalVars.moved', value: 'notes5' }] });
    const s = rooms.createSpriteFromMatch(slot('notes1'), data, at, 'r', 0, {});
    rooms.registerSpriteVariantListeners(s, data, 'r');
    const fire = (value) => { window.gameState.globalVariables.moved = value; rooms.handlers.get('global_variable_changed:moved')(); };
    fire(true);
    assert.equal(s.texture.key, PAPER);
    fire(false);
    assert.equal(s.texture.key, 'notes1');
});

test('a map decoration in a notes5 slot, with no scenario item', () => {
    reset();
    const s = buildRooms().decor('notes5', { x: 40, y: 100, width: 25, height: 32 }, at);
    assert.equal(s.texture.key, PAPER);
    assert.equal(s.y + s.height, 100);
});

// ── tray: pickup, reload, gift ──
// A notes-type item only takes a tray slot with addToNotes:false (else it is a Notepad page).
const trayNote = (data) => ({ ...data, addToNotes: false });
test('one picture in the room, in the tray after pickup, and after a reload', async () => {
    for (const [data, key] of [[trayNote(paperNote()), PAPER], [trayNote(agedNote()), AGED]]) {
        reset();
        const world = buildRooms().createSpriteAtRandomPosition({ ...data }, at, 'r', 0, {});
        assert.equal(world.texture.key, key, 'before pickup');
        world.objectId = data.id;
        world.name = data.type;
        world.setVisible = () => world;
        window.inventory._initialItemsProcessed = true;
        assert.equal((await addToInventory(world)).ok, true);
        assert.deepEqual(trayImages(), [[data.name, `${key}.png`]], 'after pickup');

        reset({ playerInventory: [{ ...data }] });
        processInitialInventoryItems();
        await settle();
        assert.deepEqual(trayImages(), [[data.name, `${key}.png`]], 'after reload');
    }
});

test('the Notepad in the tray keeps notes5', async () => {
    reset({ noticeStyle: 'aged' });
    window.inventory._initialItemsProcessed = true;
    const data = notepadItemData();
    await addToInventory({ name: 'notes5', objectId: 'inventory_notepad', scenarioData: data, setVisible() {} });
    assert.deepEqual(trayImages(), [['Notepad', 'notes5.png']]);
});

test('a note given by an NPC: the bridge and the tray show the sheet', async () => {
    reset();
    window.inventory._initialItemsProcessed = true;
    const gift = trayNote(agedNote({ id: 'gift', name: 'Gift note' }));
    const { default: bridge } = await real('systems/npc-game-bridge.js');
    window.addToInventory = addToInventory;
    window.npcManager = { getNPC: () => ({ id: 'robin', itemsHeld: [gift] }) };
    const result = await bridge.giveItem('robin', 'notes5');
    assert.equal(result.success, true, result.error);
    assert.deepEqual(trayImages(), [['Gift note', `${AGED}.png`]]);
});

test('trayImageKey: a world sheet, a stand-in and a bare notes5 texture', () => {
    reset();
    assert.equal(trayImageKey({ texture: { key: PAPER }, scenarioData: paperNote() }), PAPER);
    assert.equal(trayImageKey({ texture: { key: 'dropped_item' }, scenarioData: agedNote() }), AGED);
    assert.equal(trayImageKey({ texture: { key: 'notes5' }, scenarioData: paperNote({ type: 'notes' }) }), PAPER);
});

// ── containers ──
test('container contents and the take from it', async () => {
    reset();
    const { objectIconUrl, objectIconChain, takeStandIn } = await real('minigames/container/container-item-image.js');
    const inside = trayNote(agedNote({ id: 'case_note', name: 'Case note' }));
    assert.equal(objectIconUrl(inside, inventoryImageKey).split('/').pop(), `${AGED}.png`);
    const named = paperNote({ type: 'notes', sprite: 'notes5' });
    assert.equal(objectIconChain(named, inventoryImageKey)[0].split('/').pop(), `${PAPER}.png`);
    const standIn = takeStandIn(inside, inventoryImageKey);
    assert.equal(standIn.texture.key, AGED);
    window.inventory._initialItemsProcessed = true;
    standIn.objectId = 'case_note';
    assert.equal((await addToInventory(standIn)).ok, true);
    assert.deepEqual(trayImages(), [['Case note', `${AGED}.png`]]);
    const minigame = readFileSync(join(js, 'minigames/container/container-minigame.js'), 'utf8');
    assert.equal(minigame.split('objectIconUrl(item, inventoryImageKey)').length - 1, 2, 'contents grid and desktop icons');
});

test('a flag station reward names the sheet', async () => {
    reset();
    const src = readFileSync(join(js, 'minigames/flag-station/flag-station-minigame.js'), 'utf8');
    const s = src.indexOf('static rewardItemKey(item) {'), e = src.indexOf('\n    }\n', s);
    assert.ok(s > 0 && e > s);
    const rewardItemKey = new Function('foundNotePictureKey',
        `return function ${src.slice(s + 'static '.length, e)}\n}`)(foundNotePictureKey);
    assert.equal(rewardItemKey(paperNote()), PAPER);
    assert.equal(rewardItemKey(agedNote()), AGED);
    assert.equal(rewardItemKey({ type: 'usb' }), 'usb');
});

// ── drops and NPC hands ──
test('a note the player drops keeps its sheet', async () => {
    reset();
    const { dropTextureKey } = await real('systems/item-drop.js');
    assert.equal(dropTextureKey(paperNote()), PAPER);
    assert.equal(dropTextureKey(agedNote({ type: 'notes', sprite: 'notes5' })), AGED);
    assert.equal(dropTextureKey(notepadItemData()), 'notes5');
});

test('a note a knocked-out NPC drops keeps its sheet', async () => {
    reset();
    const { dropTextureFor } = await real('systems/npc-hostile.js');
    const all = () => true;
    assert.equal(dropTextureFor(paperNote(), all), PAPER);
    assert.equal(dropTextureFor(agedNote({ texture: 'notes5' }), all), AGED);
});

test('the copy an NPC puts on a full printer tray uses the sheet for a slot with no texture', async () => {
    reset();
    const { createEngineWorld } = await real('systems/npc-needs.js');
    const made = [];
    const scene = {
        textures: { exists: () => true },
        add: { sprite: (x, y, key) => { made.push(key); return { x, y, setOrigin() {}, setDepth() {} }; } },
    };
    const slotSprite = { x: 0, y: 0, objectId: 's1', scenarioData: agedNote({ id: 's1', outputOf: 'printer', revealOnGlobal: 'printed' }) };
    window.game = scene;
    window.rooms = { r: { objects: { printer: { x: 0, y: 0, depth: 1, scenarioData: { id: 'printer' } }, s1: slotSprite } } };
    window.gameState.globalVariables.printed = true;
    createEngineWorld().revealOutput('printer', 'sam');
    assert.deepEqual(made, [AGED]);
});
