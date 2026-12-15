// Server trust S8 (review R2 M1): a gated NPC item ships without its text (textWithheld). When the server
// accepts the give or pickup it returns the released content fields in the add answer; addToInventory
// merges them into the item the caller holds, so a note, a tray file and a pickpocket all read the text.
// Run with: node test/js/npc-give-released-text.test.mjs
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
const dir = mkdtempSync(join(tmpdir(), 'npc-give-released-text-'));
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
const inventorySource = readFileSync(join(js, 'systems/inventory.js'), 'utf8');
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

import { NPCGameBridge } from '../../public/break_escape/js/systems/npc-game-bridge.js';
const { initializeInventory, addToInventory } = await import(inventoryUrl);

let posts, answer, notesAdded;
async function reset(serverAnswer) {
    posts = [];
    notesAdded = [];
    answer = serverAnswer;
    globalThis.fetch = async (url, init) => { posts.push(JSON.parse(init.body)); return { json: async () => answer }; };
    window.breakEscapeConfig = { gameId: 77 };
    window.lockRef = item => item?.opens_lock || item?.key_id || null;
    window.gameState = { notes: [], globalVariables: {} };
    window.gameAlert = () => {};
    window.eventDispatcher = { emit() {} };
    window.gameScenario = {};
    window.addNote = (title, text) => { notesAdded.push({ title, text }); return { read: false }; };
    initializeInventory();
    window.addToInventory = addToInventory;
    for (let i = 0; i < 3; i++) await new Promise(r => setTimeout(r, 0));
    notesAdded.length = 0; // the notepad's own starter note
}

const withheldNote = () => ({ type: 'notes', id: 'relayed_note', name: 'Relayed note', takeable: true, giveRequires: true, textWithheld: true });

test('an honest gated notes give delivers the released text to the notepad', async () => {
    await reset({ success: true, released: { text: 'The password is hunter2' } });
    const npc = { id: 'relay', itemsHeld: [withheldNote()] };
    window.npcManager = { getNPC: () => npc };
    const result = await new NPCGameBridge().giveItem('relay', 'notes');
    assert.equal(result.success, true);
    assert.deepEqual(notesAdded, [{ title: 'Relayed note', text: 'The password is hunter2' }]);
    assert.equal(posts.find(p => p.item?.id === 'relayed_note').item.textWithheld, true, 'the client sent the withheld copy');
    assert.equal(npc.itemsHeld.length, 0);
});

test('without a released answer a withheld note adds nothing (the old failure the answer fixes)', async () => {
    await reset({ success: true });
    window.npcManager = { getNPC: () => ({ id: 'relay', itemsHeld: [withheldNote()] }) };
    await new NPCGameBridge().giveItem('relay', 'notes');
    assert.deepEqual(notesAdded, []);
});

test('a gated text_file lands with its fileContent and textVariants, and textWithheld is dropped', async () => {
    const variants = [{ condition: 'true', value: 'v' }];
    await reset({ success: true, released: { fileContent: 'alpha bravo', textVariants: variants } });
    const sprite = {
        objectId: 'npc_gift_1', name: 'text_file', sourceNpcId: 'relay',
        scenarioData: { type: 'text_file', id: 'wordlist', name: 'Wordlist', takeable: true, giveRequires: true, textWithheld: true },
        texture: { key: 'text_file' }
    };
    const out = await addToInventory(sprite);
    assert.equal(out.ok, true);
    assert.equal(sprite.scenarioData.fileContent, 'alpha bravo');
    assert.deepEqual(sprite.scenarioData.textVariants, variants);
    assert.equal('textWithheld' in sprite.scenarioData, false);
});

test('an answer without released leaves the item as it was', async () => {
    await reset({ success: true });
    const sprite = {
        objectId: 'npc_gift_2', name: 'text_file', sourceNpcId: 'plain',
        scenarioData: { type: 'text_file', id: 'plain_file', name: 'Plain', takeable: true, fileContent: 'own text' },
        texture: { key: 'text_file' }
    };
    await addToInventory(sprite);
    assert.equal(sprite.scenarioData.fileContent, 'own text');
});
