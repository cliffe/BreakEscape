// Two faults in the plantable devices, through the real inventory.js, plant-hiding.js,
// apply-actions.js, global-writer.js and npc-manager.js:
// - a second copy of a hidden item (same id) could be picked up, then lost by trying to hide it;
// - after a reload, restoring hideable.roomGlobal fired the mission's "hidden" message again.
// Run with: node test/js/plant-hiding-reload.test.mjs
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
const dir = mkdtempSync(join(tmpdir(), 'plant-reload-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel, rewrites = []) => {
    let code = readFileSync(join(js, rel), 'utf8');
    for (const [a, b] of rewrites) code = code.split(a).join(b);
    put(rel, code);
};
put('stubs/rooms.js', 'export const rooms = {};');
put('stubs/ink.js', 'export default class InkEngine {}');
put('stubs/config.js', "export const CSRF_TOKEN = 'x';");
put('stubs/info-label.js', 'export function setHudLabel() {} export function clearHudLabel() {}');
for (const rel of ['systems/forced-minigame-guard.js', 'systems/consumables.js', 'systems/plant-hiding.js',
    'utils/note-read-on-open.js', 'systems/found-note-sprite.js', 'systems/notice-style.js']) copy(rel);
copy('systems/inventory.js', [
    ["'../core/rooms.js'", "'../stubs/rooms.js'"], ["'./ink/ink-engine.js'", "'../stubs/ink.js'"],
    ["'../config.js'", "'../stubs/config.js'"], ["'../ui/info-label.js'", "'../stubs/info-label.js'"]]);

const dom = new JSDOM('<!doctype html><div id="inventory-container"></div>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = window.requestAnimationFrame = (f) => setTimeout(f, 0);
const url = (rel) => pathToFileURL(join(dir, rel)).href;
const real = (rel) => import(pathToFileURL(join(js, rel)).href);
const inv = await import(url('systems/inventory.js'));
const { PlantHiding, MSG_ALREADY_HIDDEN } = await import(url('systems/plant-hiding.js'));
const { applyActions } = await real('systems/apply-actions.js');
const NPCManager = (await real('systems/npc-manager.js')).default;

const KIT = 'kit_rogue_ap';
const DEF = { rooms: ['reception'], spots: 'plants', device: 'planted_rogue_ap', retrievable: true,
    roomGlobal: 'ap_room', overlay: { sprite: 'rogue_ap_tucked' } };
const HIDDEN = { item: KIT, on: 'pot_a', room: 'reception' };
const kit = (id = KIT) => ({ type: 'rogue_ap', id, name: 'pocket rogue AP', takeable: true });
const sprite = (data) => ({ name: data.type, objectId: `obj_${data.id}`, scenarioData: data, texture: { key: data.type }, setVisible() { return this; } });
const held = () => window.inventory.items.map(i => i.scenarioData.id).filter(Boolean);

let toasts;
let posts;
function reset({ hiddenDevices = [], globals = {} } = {}) {
    toasts = [];
    posts = [];
    document.getElementById('inventory-container').innerHTML = '';
    window.gameState = { notes: [], globalVariables: { ap_room: '', ...globals } };
    window.breakEscapeConfig = { gameId: 7 };
    window.gameScenario = {};
    window.rooms = {};
    window.lockRef = () => null;
    window.gameAlert = (message) => toasts.push(message);
    window.applyActions = applyActions;
    const listeners = new Map();
    window.eventDispatcher = {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off() {},
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
    globalThis.fetch = window.fetch = async (u, opts) => { posts.push(JSON.parse(opts.body)); return { status: 200, ok: true, json: async () => ({ success: true }) }; };
    window.inventory = null;
    inv.initializeInventory();
    const ph = new PlantHiding();
    window.plantHiding = ph;
    ph.load({ [KIT]: DEF }, hiddenDevices);
    return ph;
}

// ------------------------------------------------------------- a second copy

test('a hidden item counts as held: its second copy is not added and nothing is posted', async () => {
    reset({ hiddenDevices: [HIDDEN] });
    const r = await inv.addToInventory(sprite(kit()));
    assert.equal(r.reason, 'already');
    assert.deepEqual(held(), []);
    assert.deepEqual(posts.filter(p => p.item.type !== 'notepad'), []);
    assert.ok(toasts.includes('Already in inventory'), toasts.join('|'));
});

test('a one-per-type hidden item gets the one-per-type message', async () => {
    reset({ hiddenDevices: [HIDDEN] });
    await inv.addToInventory(sprite({ ...kit(), onePerType: true }));
    assert.ok(toasts.includes("You've already got one."), toasts.join('|'));
});

test('a different item of the same type is still picked up', async () => {
    reset({ hiddenDevices: [HIDDEN] });
    const r = await inv.addToInventory(sprite(kit('kit_spare')));
    assert.equal(r.reason, 'added');
    assert.deepEqual(held(), ['kit_spare']);
});

test('taking the hidden one back still puts it in the tray, and it can be picked up after', async () => {
    const ph = reset({ hiddenDevices: [HIDDEN] });
    window.showServerItem = inv.showServerItem;
    globalThis.fetch = window.fetch = async () => ({ status: 200, ok: true, json: async () => ({ success: true, item: kit() }) });
    assert.equal((await ph.retrieve(KIT)).action, 'retrieved');
    assert.deepEqual(held(), [KIT]);
    inv.removeFromInventory(window.inventory.items.find(i => i.scenarioData.id === KIT));
    assert.equal((await inv.addToInventory(sprite(kit()))).reason, 'added');
    assert.deepEqual(held(), [KIT]);
});

test('"It is already hidden." removes nothing from the tray', async () => {
    const ph = reset();
    await inv.addToInventory(sprite(kit()));
    const removed = [];
    window.removeFromInventory = (it) => removed.push(it);
    globalThis.fetch = window.fetch = async () => ({ status: 422, ok: false,
        json: async () => ({ success: false, reason: 'already_hidden', hidden: HIDDEN }) });
    const r = await ph._hide(window.inventory.items.find(i => i.scenarioData.id === KIT), KIT, { id: 'pot_b', roomId: 'reception' });
    assert.deepEqual(r, { action: 'refused', reason: 'already_hidden' });
    assert.ok(toasts.includes(MSG_ALREADY_HIDDEN));
    assert.deepEqual(removed, []);
    assert.deepEqual(held(), [KIT]);
});

// ------------------------------------------------------------- the message after a reload

// The mission's message, as a phone NPC's mapping on the room global
function message(over = {}) {
    const shown = [];
    const m = new NPCManager(window.eventDispatcher, { showBark: (b) => shown.push(b.message) });
    window.npcManager = m;
    const mapping = { eventPattern: 'global_variable_changed:ap_room', condition: 'value !== ""', cooldown: 0, bark: 'Access point hidden', ...over };
    m.npcs.set('handler', { id: 'handler', npcType: 'phone', displayName: 'Handler', eventMappings: [mapping] });
    m._setupEventMappings('handler', [mapping]);
    return shown;
}
const settle = () => new Promise(r => setTimeout(r, 10));

test('restoring the room global after a reload does not show the message; the value is still restored', async () => {
    const ph = reset({ hiddenDevices: [HIDDEN] });
    const shown = message();
    ph.syncRoom('reception');
    await settle();
    assert.equal(window.gameState.globalVariables.ap_room, 'reception');
    assert.deepEqual(shown, []);
});

test('a mapping held by holdWhileGlobal does not keep the restore to show it later', async () => {
    const ph = reset({ hiddenDevices: [HIDDEN], globals: { jammed: true } });
    const shown = message({ holdWhileGlobal: 'jammed' });
    ph.syncRoom('reception');
    await settle();
    applyActions([{ type: 'set_global', key: 'jammed', value: false }]);
    await settle();
    assert.deepEqual(shown, []);
});

test('a real hide still shows the message', async () => {
    const ph = reset();
    const shown = message();
    await inv.addToInventory(sprite(kit()));
    globalThis.fetch = window.fetch = async () => ({ status: 200, ok: true, json: async () => ({ success: true, hidden: HIDDEN }) });
    const r = await ph._hide(window.inventory.items.find(i => i.scenarioData.id === KIT), KIT, { id: 'pot_a', roomId: 'reception' });
    await settle();
    assert.equal(r.action, 'hidden');
    assert.deepEqual(shown, ['Access point hidden']);
});
