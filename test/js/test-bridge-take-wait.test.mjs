// minigame.take on a container whose minigame is up but whose items are not drawn yet (no ".loading"
// marker): it waits briefly for the items instead of answering no-takeable-items (BLIND_CHECK_3,
// sc3-favours-declined seq 104: take 56 ms after the container appeared). A box that stays empty
// still answers no-takeable-items.
// Run with: bin/test-js test/js/test-bridge-take-wait.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'bridge-take-wait-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
mkdirSync(join(dir, 'systems/test-bridge'), { recursive: true });
mkdirSync(join(dir, 'utils'), { recursive: true });
for (const f of ['systems/test-bridge/minigames.js', 'utils/display-dashes.js', 'utils/overlay-open.js']) {
    writeFileSync(join(dir, f), readFileSync(join(js, f), 'utf8'));
}
writeFileSync(join(dir, 'systems/test-bridge/input.js'),
    'export const clickElement = (el) => { (globalThis.__clicks ||= []).push(el.title); };\nexport const disabledState = () => null;\n' +
    'export const sleep = (ms) => new Promise(r => setTimeout(r, ms));\n' +
    'export const sleepFrames = async () => {};\n' +
    ['typeInto', 'keyDown', 'keyUp'].map(n => `export const ${n} = () => {};`).join('\n') + '\n');
writeFileSync(join(dir, 'systems/test-bridge/state.js'),
    "export const activeMinigameSummary = () => (window.MinigameFramework.currentMinigame ? { id: window.__activeId || 'container' } : null);\n");
writeFileSync(join(dir, 'systems/test-bridge/log.js'), 'export const logAction = () => {};\n');

const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { minigameBridge } = await import(pathToFileURL(join(dir, 'systems/test-bridge/minigames.js')));

function openContainer() {
    const container = document.createElement('div');
    document.body.appendChild(container);
    window.MinigameFramework = { currentMinigame: { container, isTestVisible: () => true } };
    window.__activeId = 'container';
    globalThis.__clicks = [];
    return container;
}
function drawItem(container, title) {
    const el = document.createElement('div');
    el.className = 'container-content-item';
    el.title = title;
    container.appendChild(el);
}

test('items drawn a little after the container opened (no loading marker): take waits and takes', async () => {
    const c = openContainer();
    setTimeout(() => drawItem(c, 'Parcel book'), 300);
    const r = await minigameBridge.take('Parcel book');
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(r.took, 'Parcel book');
    assert.deepEqual(globalThis.__clicks, ['Parcel book']);
});

test('items already there: no wait', async () => {
    const c = openContainer();
    drawItem(c, 'Key');
    const t0 = Date.now();
    assert.equal((await minigameBridge.take('Key')).ok, true);
    assert.ok(Date.now() - t0 < 200);
});

test('a container that stays empty still answers no-takeable-items, after the short wait', async () => {
    openContainer();
    const t0 = Date.now();
    const r = await minigameBridge.take('Key');
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'no-takeable-items');
    assert.ok(Date.now() - t0 >= 1900 && Date.now() - t0 < 4000);
});

test('a viewer on top (not the container) is not waited for', async () => {
    const c = openContainer();
    window.__activeId = 'text-file';
    const t0 = Date.now();
    const r = await minigameBridge.take('Key');
    assert.equal(r.reason, 'note-open');
    assert.ok(Date.now() - t0 < 300);
});

test('take with no item (a tester sent a name field, args empty) says take-needs-item, not no-item-matching:undefined', async () => {
    const c = openContainer();
    drawItem(c, "Officer's robe");
    for (const bad of [undefined, null, '']) {
        const r = await minigameBridge.take(bad);
        assert.equal(r.ok, false);
        assert.equal(r.reason, 'take-needs-item', JSON.stringify(r));
        assert.match(r.hint, /args/);
    }
    assert.deepEqual(globalThis.__clicks, []);
});

test('take accepts an object with name, item or index', async () => {
    const c = openContainer();
    drawItem(c, "Officer's robe");
    drawItem(c, 'Key');
    assert.equal((await minigameBridge.take({ name: 'robe' })).took, "Officer's robe");
    assert.equal((await minigameBridge.take({ item: 'key' })).took, 'Key');
    assert.equal((await minigameBridge.take({ index: 1 })).took, 'Key');
});
