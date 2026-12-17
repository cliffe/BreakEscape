// The tray's own MutationObserver (class + subtree) must settle once the Notepad is pinned.
// classList.add of a token already present still queues a mutation record, so an unguarded pin
// made the observer call updateTrayOverflow() again for ever (the eh_lodge page froze).
// Real jsdom DOM and real MutationObserver; globals are restored afterwards.
// Run with: node --test test/js/inventory-notepad-observer.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const js = join(root, 'js');
// scratch module copies go beside this test (gitignored tmp/), not in the OS temp directory
const scratchRoot = join(dirname(fileURLToPath(import.meta.url)), '../../tmp');
const dir = mkdtempSync(join(scratchRoot, 'inventory-notepad-observer-'));
const stub = (out, c) => writeFileSync(join(dir, out), c);
stub('rooms-stub.mjs', 'export const rooms = {};');
stub('ink-stub.mjs', 'export default class InkEngine {}');
stub('config-stub.mjs', "export const CSRF_TOKEN = 'x';");
stub('info-label-stub.mjs', 'export function setHudLabel() {} export function clearHudLabel() {}');
stub('guard-stub.mjs', 'export function inventoryBlockedByForcedMinigame() { return false; }');
stub('consumables-stub.mjs', 'export function markObjectConsumed() {}');
let code = readFileSync(join(js, 'systems/inventory.js'), 'utf8');
for (const [a, b] of [
    ["'../core/rooms.js'", "'./rooms-stub.mjs'"], ["'./ink/ink-engine.js'", "'./ink-stub.mjs'"],
    ["'../config.js'", "'./config-stub.mjs'"], ["'../ui/info-label.js'", "'./info-label-stub.mjs'"],
    ["'./forced-minigame-guard.js'", "'./guard-stub.mjs'"], ["'./consumables.js'", "'./consumables-stub.mjs'"],
]) code = code.replace(a, b);
writeFileSync(join(dir, 'inventory.mjs'), code);

const dom = new JSDOM('<!doctype html><body><div id="inventory-container"></div></body>');
const saved = {};
const setG = (k, v) => { saved[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); };
for (const k of ['window', 'document', 'getComputedStyle', 'MutationObserver']) setG(k, k === 'window' ? dom.window : k === 'document' ? dom.window.document : dom.window[k]);
after(() => {
    for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
});

const { updateTrayOverflow, watchTrayOverflow, TRAY_NOTEPAD_PIN_CLASS } = await import(pathToFileURL(join(dir, 'inventory.mjs')).href);

const doc = dom.window.document;
const container = doc.getElementById('inventory-container');
const mkSlot = (type) => {
    const slot = doc.createElement('div');
    slot.className = 'inventory-slot';
    const item = doc.createElement('div');
    item.className = 'inventory-item';
    item.scenarioData = { type };
    slot.appendChild(item);
    return slot;
};
const np = mkSlot('notepad');
container.append(np, mkSlot('key'), mkSlot('note'));

const settle = () => new Promise((r) => setTimeout(r, 30));

test('jsdom control: add of a token already present queues a record, toggle(x, true) does not', async () => {
    const el = doc.createElement('div');
    el.className = 'a';
    doc.body.appendChild(el);
    let n = 0;
    const mo = new dom.window.MutationObserver((recs) => { n += recs.length; });
    mo.observe(el, { attributes: true, attributeFilter: ['class'] });
    el.classList.toggle('a', true);
    await settle();
    assert.equal(n, 0, 'toggle with force on a present token writes nothing');
    el.classList.add('a');
    await settle();
    assert.ok(n >= 1, 'add of a present token still queues a mutation record');
    mo.disconnect();
    el.remove();
});

test('the pin class is set once and a repeat update writes no class or left', async () => {
    updateTrayOverflow();
    assert.ok(np.classList.contains(TRAY_NOTEPAD_PIN_CLASS));
    await settle();
    const recs = [];
    const mo = new dom.window.MutationObserver((r) => recs.push(...r));
    mo.observe(container, { attributes: true, subtree: true, attributeFilter: ['class', 'style'] });
    for (let i = 0; i < 5; i++) updateTrayOverflow();
    await settle();
    mo.disconnect();
    assert.equal(recs.length, 0, `repeat updates queued ${recs.length} records`);
});

test('the real tray observer settles: bounded update count, no endless loop', async () => {
    let calls = 0;
    const origAttr = dom.window.Element.prototype.setAttribute;
    // count class attribute writes on the whole strip while the real observer is watching
    dom.window.Element.prototype.setAttribute = function (name, value) {
        if (name === 'class') calls++;
        return origAttr.call(this, name, value);
    };
    const recs = [];
    const probe = new dom.window.MutationObserver((r) => recs.push(...r));
    probe.observe(container, { attributes: true, childList: true, subtree: true, attributeFilter: ['class'] });
    watchTrayOverflow(container);           // production wiring: the observer plus one update
    container.appendChild(mkSlot('tool'));  // a real change: the observer fires once and settles
    await settle();
    await settle();
    probe.disconnect();
    dom.window.Element.prototype.setAttribute = origAttr;
    assert.ok(recs.length <= 6, `strip kept mutating: ${recs.length} records`);
    assert.ok(np.classList.contains(TRAY_NOTEPAD_PIN_CLASS));
});
