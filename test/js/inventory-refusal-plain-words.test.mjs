// m01 touch play (24 Dec): tapping a cup toasted "Invalid Action / Item not found in
// scenario: office-misc-cup", the server's own wording. A refused pick-up now shows the
// player plain words, the same for every refusal (so a hidden item reads exactly like an
// invented one), and the server's message goes to console.warn only.
// Run with: node test/js/inventory-refusal-plain-words.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'inventory-refusal-'));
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

globalThis.window = {};
globalThis.document = { getElementById: () => null, createElement: () => ({ style: {}, appendChild() {}, addEventListener() {} }) };
const { addToInventory } = await import(inventoryUrl);

function refuseWith(message) {
    globalThis.fetch = async () => ({ json: async () => ({ success: false, message }) });
    Object.assign(window, {
        breakEscapeConfig: { gameId: 1 },
        lockRef: () => null,
        inventory: { items: [] },
        gameState: { notes: [], globalVariables: {} },
        gameScenario: {},
    });
}

async function refusalShown(message, scenarioData) {
    refuseWith(message);
    const toasts = [];
    const warns = [];
    window.gameAlert = (...a) => toasts.push(a);
    const realWarn = console.warn;
    console.warn = (...a) => warns.push(a.join(' '));
    try {
        const r = await addToInventory({ name: scenarioData.type, objectId: scenarioData.id, scenarioData });
        assert.equal(r.ok, false);
        assert.equal(r.reason, 'rejected');
    } finally {
        console.warn = realWarn;
    }
    return { toasts, warns };
}

const cup = { id: 'it_room_office-misc-cup_7', type: 'office-misc-cup', name: 'Cup of coffee', decor: true, takeable: true };

test('a refused pick-up shows plain words, never the server message', async () => {
    const { toasts, warns } = await refusalShown('Item not found in scenario: office-misc-cup', cup);
    assert.equal(toasts.length, 1);
    const shown = toasts[0].slice(0, 3).join(' ');
    assert.match(shown, /You can't take that\./);
    assert.doesNotMatch(shown, /scenario|Invalid Action|office-misc-cup/);
    assert.ok(warns.some(w => w.includes('Item not found in scenario: office-misc-cup')), 'server message kept in console.warn');
});

test('a hidden item and an invented one are refused with identical words', async () => {
    const hidden = await refusalShown('Item not found in scenario: notes', { id: 'locked_box_note', type: 'notes', name: 'Note', takeable: true });
    const invented = await refusalShown('Item not found in scenario: notes', { id: 'made_up_xyz', type: 'notes', name: 'Note', takeable: true });
    const other = await refusalShown('NPC not encountered: someone', { id: 'gift', type: 'notes', name: 'Note', takeable: true });
    assert.deepEqual(hidden.toasts, invented.toasts);
    assert.deepEqual(hidden.toasts, other.toasts);
});

const note = { id: 'planted_usb', type: 'notes', name: 'Note', takeable: true };
const shownFor = async (message) => (await refusalShown(message, note)).toasts.map(t => t[0]);

test('a device in use is told as the server says it, by exact match only', async () => {
    assert.deepEqual(await shownFor('That device is already in use'), ['That device is already in use']);
    assert.deepEqual(await shownFor('That device is already in use: usb_7'), ["You can't take that."]);
});

test('a lapsed desktop session asks the player to sign in again, without the PC id', async () => {
    const { toasts, warns } = await refusalShown('Not signed in: reception_pc', note);
    assert.deepEqual(toasts.map(t => t[0]), ['Sign in again to take files.']);
    assert.ok(warns.some(w => w.includes('Not signed in: reception_pc')), 'server message kept in console.warn');
});

test('a refusal with no message reads the same as one with a message', async () => {
    const none = await refusalShown(undefined, cup);
    const some = await refusalShown('Item not found in scenario: office-misc-cup', cup);
    assert.deepEqual(none.toasts, some.toasts);
});

async function toastForSecond(held, scenarioData) {
    refuseWith('unused');
    globalThis.fetch = async () => { throw new Error('a copy already held never reaches the server'); };
    window.inventory.items = [{ scenarioData: held }];
    const toasts = [];
    window.gameAlert = (...a) => toasts.push(a[0]);
    const r = await addToInventory({ name: scenarioData.type, objectId: scenarioData.id, scenarioData });
    assert.equal(r.reason, 'already');
    return toasts;
}

test("a second one-per-type item says You've already got one", async () => {
    const toasts = await toastForSecond({ id: 'kit_gun', type: 'revolver' },
        { id: 'case_gun', type: 'revolver', name: 'Service revolver', onePerType: true });
    assert.deepEqual(toasts, ["You've already got one."]);
});

test('other duplicates keep the old words', async () => {
    const toasts = await toastForSecond({ id: 'n1', type: 'notes' }, { id: 'n1', type: 'notes', name: 'Note' });
    assert.deepEqual(toasts, ['Already in inventory']);
});
