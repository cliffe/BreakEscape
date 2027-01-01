// The Notepad slot is made at once, first, in a fresh game and after a reload. Its server
// add used to be awaited before the slot existed, while items restored from the server's
// inventory were appended at once, so the Notepad sat mid-bar in a fresh game and last
// after a reload. The add is now sent once, not awaited, and only when the server's
// inventory lacks the notepad. The key ring slot keeps its place as keys are added.
// Run with: node test/js/inventory-order-reload.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'inventory-order-reload-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const copy = (src, out, rewrites = []) => {
    let code = readFileSync(join(js, src), 'utf8');
    for (const [a, b] of rewrites) code = code.replace(a, b);
    writeFileSync(join(dir, out), code);
    return pathToFileURL(join(dir, out)).href;
};
const stub = (out, code) => { writeFileSync(join(dir, out), code); };

stub('rooms-stub.mjs', 'export const rooms = {};');
stub('ink-stub.mjs', 'export default class InkEngine {}');
stub('config-stub.mjs', "export const CSRF_TOKEN = 'x';");
stub('info-label-stub.mjs', 'export function setHudLabel() {} export function clearHudLabel() {}');
copy('systems/forced-minigame-guard.js', 'forced-minigame-guard.mjs');
copy('systems/consumables.js', 'consumables.mjs');
const inventoryUrl = copy('systems/inventory.js', 'inventory.mjs', [
    ['function updateKeyRingDisplay()', 'export function updateKeyRingDisplay()'],
    ["'../core/rooms.js'", "'./rooms-stub.mjs'"],
    ["'./ink/ink-engine.js'", "'./ink-stub.mjs'"],
    ["'../config.js'", "'./config-stub.mjs'"],
    ["'../ui/info-label.js'", "'./info-label-stub.mjs'"],
    ["'./forced-minigame-guard.js'", "'./forced-minigame-guard.mjs'"],
    ["'./consumables.js'", "'./consumables.mjs'"],
]);


const dom = new JSDOM('<!doctype html><div id="inventory-container"></div>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { addToInventory, initializeInventory, processInitialInventoryItems, updateKeyRingDisplay, registerTrayRule } = await import(inventoryUrl);

const phone = { type: 'phone', id: 'start_phone', name: 'Phone', takeable: true };
const lockpick = { type: 'lockpick', id: 'start_lockpick', name: 'Lockpick Set', takeable: true };
const pickup = { type: 'tool', id: 'pickup_one', name: 'Screwdriver', takeable: true };
const pickup2 = { type: 'tool', id: 'pickup_two', name: 'Torch', takeable: true };
const keyA = { type: 'key', id: 'key_a', name: 'Key A', key_id: 'lock_a', keyPins: [1, 2, 3], takeable: true };
const keyB = { type: 'key', id: 'key_b', name: 'Key B', key_id: 'lock_b', keyPins: [3, 2, 1], takeable: true };

let posts;
let emitted;
let fetchImpl;
function setup({ playerInventory, fetchDelay = 20, fail = null } = {}) {
    posts = [];
    fetchImpl = async (url, opts) => {
        const body = JSON.parse(opts.body);
        posts.push({ url, body });
        await new Promise(r => setTimeout(r, fetchDelay));
        if (fail === 'reject') throw new Error('offline');
        if (fail === 'refuse') return { json: async () => ({ success: false, message: 'no' }) };
        return { json: async () => ({ success: true }) };
    };
    globalThis.fetch = (...a) => fetchImpl(...a);
    document.getElementById('inventory-container').innerHTML = '';
    window.breakEscapeConfig = { gameId: 91 };
    window.lockRef = item => item?.opens_lock || item?.key_id || null;
    window.gameState = { notes: [], globalVariables: {} };
    window.gameAlert = () => {};
    emitted = [];
    window.eventDispatcher = { emit(name, data) { emitted.push({ name, data }); } };
    window.gameScenario = playerInventory ? { playerInventory } : {};
    delete window.inventory;
}
const settle = (ms = 60) => new Promise(r => setTimeout(r, ms));
const order = () => [...document.querySelectorAll('#inventory-container .inventory-slot > img')]
    .map(i => i.scenarioData?.type === 'key_ring' ? 'key_ring' : i.scenarioData?.name);
const live = async item => addToInventory({ name: item.type, objectId: item.id, scenarioData: { ...item } });
const notepadPosts = () => posts.filter(p => p.body.item?.type === 'notepad');

// a fresh game: start items arrive as the server's playerInventory (no notepad yet)
async function freshGame() {
    setup({ playerInventory: [phone, lockpick] });
    initializeInventory();
    processInitialInventoryItems();
}

test('fresh game: the notepad slot exists at once and is first, before the server answers', async () => {
    await freshGame();
    assert.deepEqual(order(), ['Notepad', 'Phone', 'Lockpick Set']);
    await settle();
    assert.deepEqual(order(), ['Notepad', 'Phone', 'Lockpick Set']);
});

test('a reload gives the same order as the fresh game that picked the items up', async () => {
    await freshGame();
    await settle();
    await live(pickup);
    await live(pickup2);
    const before = order();
    assert.deepEqual(before, ['Notepad', 'Phone', 'Lockpick Set', 'Screwdriver', 'Torch']);

    // reload: the server holds start items, the notepad it was sent, then the pickups
    setup({ playerInventory: [phone, lockpick, { type: 'notepad', name: 'Notepad' }, pickup, pickup2] });
    initializeInventory();
    processInitialInventoryItems();
    assert.deepEqual(order(), before, 'in place at once');
    await settle();
    assert.deepEqual(order(), before, 'and after any late reply');
});

test('the notepad add is sent once, unawaited, when the server inventory lacks it', async () => {
    await freshGame();
    assert.equal(notepadPosts().length, 1);
    assert.equal(notepadPosts()[0].body.action_type, 'add');
    assert.equal(notepadPosts()[0].url, '/break_escape/games/91/inventory');
    await settle();
    assert.equal(notepadPosts().length, 1);
    assert.equal(document.querySelectorAll('[data-type="notepad"]').length, 1);
});

test('no notepad add on a reload that already holds one', async () => {
    setup({ playerInventory: [phone, { type: 'notepad', name: 'Notepad' }, pickup] });
    initializeInventory();
    processInitialInventoryItems();
    await settle();
    assert.equal(notepadPosts().length, 0);
    assert.deepEqual(order(), ['Notepad', 'Phone', 'Screwdriver']);
});

test('a failed notepad add keeps the slot and raises nothing unhandled', async () => {
    const unhandled = [];
    const onUnhandled = e => unhandled.push(e);
    process.on('unhandledRejection', onUnhandled);
    for (const fail of ['reject', 'refuse']) {
        setup({ playerInventory: [phone], fail });
        initializeInventory();
        processInitialInventoryItems();
        await settle();
        assert.deepEqual(order(), ['Notepad', 'Phone'], fail);
    }
    // a fetch that throws at once
    setup({ playerInventory: [phone] });
    globalThis.fetch = () => { throw new Error('sync boom'); };
    initializeInventory();
    processInitialInventoryItems();
    await settle();
    assert.deepEqual(order(), ['Notepad', 'Phone']);
    process.off('unhandledRejection', onUnhandled);
    assert.deepEqual(unhandled, []);
});

test('the key ring keeps its place as keys are added, and a reload agrees', async () => {
    await freshGame();
    await settle();
    await live(keyA);
    await live(pickup);
    await live(keyB);
    const before = order();
    assert.deepEqual(before, ['Notepad', 'Phone', 'Lockpick Set', 'key_ring', 'Screwdriver']);

    setup({ playerInventory: [phone, lockpick, { type: 'notepad', name: 'Notepad' }, keyA, pickup, keyB] });
    initializeInventory();
    processInitialInventoryItems();
    await settle();
    assert.deepEqual(order(), before);
});

test('item_picked_up:notepad is still emitted once with a payload, for a fresh game and a reload', async () => {
    await freshGame();
    await settle();
    const fresh = emitted.filter(e => e.name === 'item_picked_up:notepad');
    assert.equal(fresh.length, 1);
    assert.equal(fresh[0].data.itemType, 'notepad');
    assert.equal(fresh[0].data.itemName, 'Notepad');

    setup({ playerInventory: [phone, { type: 'notepad', name: 'Notepad' }] });
    initializeInventory();
    processInitialInventoryItems();
    await settle();
    assert.equal(emitted.filter(e => e.name === 'item_picked_up:notepad').length, 1);
});

test('no playerInventory at all (a scenario with no start items): notepad only, one POST', async () => {
    setup({});
    initializeInventory();
    processInitialInventoryItems();
    assert.deepEqual(order(), ['Notepad']);
    await settle();
    assert.equal(notepadPosts().length, 1);
    assert.equal(posts.length, 1);
    assert.deepEqual(order(), ['Notepad']);
    // and a pickup lands after it
    await live(pickup);
    assert.deepEqual(order(), ['Notepad', 'Screwdriver']);
});

test('last key leaves, then a new key: the old ring slot goes and the new ring is appended at the end', async () => {
    await freshGame();
    await settle();
    await live(keyA);
    await live(pickup);
    assert.deepEqual(order(), ['Notepad', 'Phone', 'Lockpick Set', 'key_ring', 'Screwdriver']);
    window.inventory.keyRing.keys = [];
    updateKeyRingDisplay();
    assert.equal(window.inventory.keyRing.slot, null);
    assert.equal(order().includes('key_ring'), false);
    await live(keyB);
    assert.equal(order().filter(n => n === 'key_ring').length, 1);
    assert.equal(order().at(-1), 'key_ring');
});

test('a ring slot hidden by a tray rule stays hidden and in place after a rebuild', async () => {
    await freshGame();
    await settle();
    await live(keyA);
    await live(pickup);
    const off = registerTrayRule(item => (item.scenarioData?.type === 'key_ring' ? { hidden: true } : null));
    const slotOf = () => window.inventory.keyRing.slot;
    assert.equal(slotOf().classList.contains('tray-hidden'), true);
    await live(keyB);
    assert.equal(slotOf().classList.contains('tray-hidden'), true, 'the rebuilt slot is hidden too');
    assert.deepEqual(order(), ['Notepad', 'Phone', 'Lockpick Set', 'key_ring', 'Screwdriver']);
    off();
    assert.equal(slotOf().classList.contains('tray-hidden'), false);
});

test('a key already second or later on the ring is not listed twice; a same-named different key stays', async () => {
    setup();
    await initializeInventory();
    const ring = () => window.inventory.keyRing.keys.map(k => k.scenarioData.id || k.scenarioData.key_id || k.scenarioData.keyPins.join());
    const bare = { type: 'key', name: 'Spare', keyPins: [1, 1, 1], takeable: true };
    await live(keyA);
    await live(keyB);
    assert.equal((await live(keyB)).reason, 'already');
    await live(bare);
    assert.equal((await live(bare)).reason, 'already');
    await live({ ...bare, keyPins: [2, 2, 2] });
    await live({ ...keyA, id: 'key_a2', key_id: 'lock_a2' });
    assert.deepEqual(ring(), ['key_a', 'key_b', '1,1,1', '2,2,2', 'key_a2']);
});
