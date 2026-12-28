// LIVEFIX3 b (live play B, F4): Ash's hip flask in test_topic_clues vanished on a tap and never reached the bag. It was
// authored as type "notes" with no text, so addToInventory's notes-family branch took it as a Notepad page: the server
// stored it, the room copy was hidden, and no tray slot was made (and with no text, no Notepad page either). The flask
// is now a plain item. This test reads the flask exactly as the scenario authors it and runs the real addToInventory
// with the server's answer shapes: accepted, it gets a tray slot; refused, it stays in the room with a plain line.
// Run with: node test/js/topic-flask-pickup.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'topic-flask-pickup-'));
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
const { addToInventory, initializeInventory } = await import(inventoryUrl);

const erb = readFileSync(join(here, '../../scenarios/test_topic_clues/scenario.json.erb'), 'utf8');
const scenario = JSON.parse(erb.replace(/<%#[\s\S]*?%>/g, ''));
const flaskData = Object.values(scenario.rooms).flatMap(r => r.objects || []).find(o => o.id === 'tc_flask');

let toasts;
function reset(answer) {
    toasts = [];
    document.getElementById('inventory-container').innerHTML = '';
    globalThis.fetch = async () => ({ json: async () => answer });
    window.breakEscapeConfig = { gameId: 77 };
    window.lockRef = () => null;
    window.gameState = { notes: [], globalVariables: {} };
    window.addNote = () => null;
    window.gameAlert = (...a) => toasts.push(a);
    window.eventDispatcher = { emit() {} };
    window.gameScenario = {}; // no start items: only the flask is in the tray
    initializeInventory();
}
const roomFlask = () => {
    const sprite = { name: flaskData.type, objectId: 'tc_flask', scenarioData: { ...flaskData }, active: true, visible: true };
    sprite.setVisible = v => { sprite.visible = v; };
    return sprite;
};

test('the scenario authors the flask as a takeable item', () => {
    assert.ok(flaskData, 'tc_flask is in a room');
    assert.equal(flaskData.takeable, true);
});

test('accepted, the flask reaches the bag: a tray slot and window.inventory.items', async () => {
    reset({ success: true });
    const sprite = roomFlask();
    const slots = () => document.querySelectorAll('#inventory-container .inventory-slot').length;
    const before = slots();
    const r = await addToInventory(sprite);
    assert.deepEqual([r.ok, r.reason], [true, 'added']);
    const held = window.inventory.items.find(it => it.scenarioData?.id === 'tc_flask');
    assert.ok(held, 'the flask is held');
    assert.ok(held.isConnected, 'and shown in the tray');
    assert.equal(slots(), before + 1, 'one new tray slot');
    assert.equal(sprite.visible, false, 'the room copy is gone');
});

test('refused, the flask stays in the room and the player gets a plain line', async () => {
    reset({ success: false, message: 'Item not found in scenario: tc_flask' });
    const sprite = roomFlask();
    const before = window.inventory.items.length;
    const warn = console.warn;
    console.warn = () => {};
    try {
        const r = await addToInventory(sprite);
        assert.deepEqual([r.ok, r.reason], [false, 'rejected']);
    } finally {
        console.warn = warn;
    }
    assert.equal(sprite.visible, true, 'still drawn');
    assert.equal(sprite.active, true, 'still takeable');
    assert.equal(window.inventory.items.length, before, 'nothing added');
    assert.deepEqual(toasts.map(t => t[0]), ["You can't take that."]);
});
