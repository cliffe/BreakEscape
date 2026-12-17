// The Notepad stays reachable as the tray fills: its slot is pinned beside the portrait group
// and left out of the scrolling slots, so the snapped windows never carry it off screen.
// Run with: node --test test/js/inventory-notepad-pinned.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

// Globals this file sets are put back afterwards (the console too)
const savedGlobals = {};
for (const k of ['window', 'document']) savedGlobals[k] = Object.getOwnPropertyDescriptor(globalThis, k);
const savedConsole = {};
for (const k of ['log', 'info', 'debug']) { savedConsole[k] = console[k]; console[k] = () => {}; }
after(() => {
    for (const [k, d] of Object.entries(savedGlobals)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
    for (const [k, f] of Object.entries(savedConsole)) console[k] = f;
});
const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const js = join(root, 'js');
// scratch module copies go beside this test (gitignored tmp/), not in the OS temp directory
const scratchRoot = join(dirname(fileURLToPath(import.meta.url)), '../../tmp');
const dir = mkdtempSync(join(scratchRoot, 'inventory-notepad-pinned-'));
const stub = (out, c) => writeFileSync(join(dir, out), c);
stub('rooms-stub.mjs', 'export const rooms = {};');
stub('ink-stub.mjs', 'export default class InkEngine {}');
stub('config-stub.mjs', "export const CSRF_TOKEN = 'x';");
stub('info-label-stub.mjs', 'export function setHudLabel() {} export function clearHudLabel() {}');
stub('guard-stub.mjs', 'export function inventoryBlockedByForcedMinigame() { return false; }');
stub('consumables-stub.mjs', 'export function markObjectConsumed() {}');
const source = readFileSync(join(js, 'systems/inventory.js'), 'utf8');
let code = source;
for (const [a, b] of [
    ["'../core/rooms.js'", "'./rooms-stub.mjs'"], ["'./ink/ink-engine.js'", "'./ink-stub.mjs'"],
    ["'../config.js'", "'./config-stub.mjs'"], ["'../ui/info-label.js'", "'./info-label-stub.mjs'"],
    ["'./forced-minigame-guard.js'", "'./guard-stub.mjs'"], ["'./consumables.js'", "'./consumables-stub.mjs'"],
]) code = code.replace(a, b);
writeFileSync(join(dir, 'inventory.mjs'), code);
globalThis.window = { addEventListener() {} };
globalThis.document = { getElementById: () => null };
const { trayNotepadSlot, TRAY_NOTEPAD_PIN_CLASS } = await import(pathToFileURL(join(dir, 'inventory.mjs')).href);

const slot = (type) => ({ querySelector: () => ({ scenarioData: { type } }) });
const strip = (slots) => ({ querySelectorAll: () => slots });

test('the Notepad slot is found wherever it sits among the slots', () => {
    const np = slot('notepad');
    assert.equal(trayNotepadSlot(strip([slot('key'), np, slot('note')])), np);
    assert.equal(trayNotepadSlot(strip([np, slot('key')])), np);
});

test('no Notepad slot gives null (a tray without one is unchanged)', () => {
    assert.equal(trayNotepadSlot(strip([slot('key'), slot('note')])), null);
    assert.equal(trayNotepadSlot(strip([])), null);
    assert.equal(trayNotepadSlot(null), null);
});

test('the pin is wired into the tray maths and styled as pixel UI', () => {
    assert.equal(TRAY_NOTEPAD_PIN_CLASS, 'tray-notepad-pinned');
    // the scrolling slots leave the Notepad out, and the pinned width counts it
    assert.match(source, /filter\(el => el !== np && el\.offsetWidth > 0\)/);
    assert.match(source, /trayGroupRight\(container\) \+ trayNotepadBox\(container\)\.w/);
    assert.match(source, /trayPinNotepad\(container\);\s*\n\s*let side/);
    const css = readFileSync(join(root, 'css/ui-themes.css'), 'utf8');
    const rule = css.match(/\.inventory-slot\.tray-notepad-pinned \{[^}]*\}/)?.[0] || '';
    assert.match(rule, /position: sticky/);
    assert.doesNotMatch(rule, /border-radius/);
});
