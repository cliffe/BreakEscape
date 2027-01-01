// E-H: clicking the RFID cloner in the inventory while an RFID minigame is open must not
// restart it in unlock mode (which ended the open one and lost a read in progress).
// Run with: node --test test/js/rfid-cloner-click-guard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = (p) => join(here, '../../public/break_escape/js', p);
const dir = mkdtempSync(join(tmpdir(), 'rfid-cloner-guard-'));
writeFileSync(join(dir, 'base-minigame.mjs'), 'export class MinigameScene {}\n');
writeFileSync(join(dir, 'manager.mjs'),
    readFileSync(js('minigames/framework/minigame-manager.js'), 'utf8').split("'./base-minigame.js'").join("'./base-minigame.mjs'"));
globalThis.window = {};
const { MinigameFramework } = await import(pathToFileURL(join(dir, 'manager.mjs')).href);

function withCurrent(m) { return Object.assign(Object.create(MinigameFramework), { currentMinigame: m }); }

test('isOpen: true only for an open, not-ending minigame of that type', () => {
    assert.equal(withCurrent(null).isOpen('rfid'), false);
    assert.equal(withCurrent({ _sceneType: 'rfid' }).isOpen('rfid'), true);
    assert.equal(withCurrent({ _sceneType: 'rfid', _ending: true }).isOpen('rfid'), false);
    assert.equal(withCurrent({ _sceneType: 'person-chat' }).isOpen('rfid'), false);
});

// The cloner branch of handleObjectInteraction, run against a stubbed window.
function clonerBranch() {
    const src = readFileSync(js('systems/interactions.js'), 'utf8');
    const start = src.indexOf('if (sprite.scenarioData.type === "rfid_cloner")');
    assert.ok(start > 0, 'cloner branch found');
    let depth = 0, i = src.indexOf('{', start);
    const open = i;
    for (; i < src.length; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}' && --depth === 0) break;
    }
    // returns 'handled' when the branch returned, 'fallthrough' otherwise
    return new Function('sprite', 'window', `${src.slice(open, i + 1)}\nreturn 'fallthrough';`);
}

function run(current) {
    const started = [];
    const fw = withCurrent(current);
    const win = { MinigameFramework: fw, startRFIDMinigame: (...a) => started.push(a) };
    const sprite = { objectId: 'inventory_rfid_cloner', scenarioData: { type: 'rfid_cloner' } };
    const out = clonerBranch()(sprite, win);
    return { out, started };
}

test('cloner click with no minigame open starts the RFID minigame in unlock mode', () => {
    const { out, started } = run(null);
    assert.equal(out, undefined);
    assert.equal(started.length, 1);
    assert.equal(started[0][2].mode, 'unlock');
});

test('cloner click while an RFID read is open is ignored, keeping the read', () => {
    const { out, started } = run({ _sceneType: 'rfid', mode: 'clone' });
    assert.equal(out, undefined);
    assert.equal(started.length, 0);
});

test('cloner click while an RFID minigame is closing opens a fresh one', () => {
    const { started } = run({ _sceneType: 'rfid', _ending: true });
    assert.equal(started.length, 1);
});

// UX slice 3a R5: the tray copier's Read said "No keycards in inventory" with one held
test('the tray copier opens with the held keycards for its Read list', () => {
    const started = [];
    const badge = { scenarioData: { type: 'keycard', name: 'Visitor card', card_id: 'v1' } };
    const win = { MinigameFramework: withCurrent(null), startRFIDMinigame: (...a) => started.push(a),
        inventory: { items: [{ scenarioData: { type: 'rfid_cloner' } }, badge, { scenarioData: { type: 'notes' } }, null] } };
    clonerBranch()({ objectId: 'inventory_rfid_cloner', scenarioData: { type: 'rfid_cloner' } }, win);
    assert.equal(started.length, 1);
    assert.deepEqual(started[0][2].availableCards, [badge]);
    assert.equal(started[0][2].hasCloner, true);
    // No inventory at all: an empty list, not a throw
    started.length = 0;
    clonerBranch()({ objectId: 'inventory_rfid_cloner', scenarioData: { type: 'rfid_cloner' } },
        { MinigameFramework: withCurrent(null), startRFIDMinigame: (...a) => started.push(a) });
    assert.deepEqual(started[0][2].availableCards, []);
});

// A tap on the carried PIN cracker did nothing at all: it says how it is used, as the lock picks do
test('the carried PIN cracker answers a tap with how it is used', async () => {
    const src = readFileSync(js('systems/interactions.js'), 'utf8');
    const start = src.indexOf('if (sprite.scenarioData.type === "pin-cracker"');
    assert.ok(start > 0, 'PIN cracker branch found');
    const end = src.indexOf('\n    }\n', start) + 6;
    const branch = new Function('sprite', 'window', `${src.slice(start, end)}\nreturn 'fallthrough';`);
    const { bagItemWords } = await import('data:text/javascript,' + encodeURIComponent(readFileSync(js('ui/inventory-bag-model.js'), 'utf8')));
    const said = [];
    const win = { gameAlert: (...a) => said.push(a) };
    const data = { type: 'pin-cracker', name: 'PIN cracker' };
    assert.equal(branch({ objectId: 'inventory_pin', scenarioData: data }, win), undefined);
    assert.deepEqual(said[0].slice(0, 3), [bagItemWords(data), 'info', 'PIN cracker.']);
    // on the floor it is picked up as before, and one with its own words still shows them
    assert.equal(branch({ objectId: 'room_pin', scenarioData: data }, win), 'fallthrough');
    assert.equal(branch({ objectId: 'inventory_pin', scenarioData: { ...data, observations: 'A box.' } }, win), 'fallthrough');
    assert.equal(said.length, 1);
});
