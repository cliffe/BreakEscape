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
const { trayNotepadSlot, trayPhoneSlot, TRAY_NOTEPAD_PIN_CLASS, TRAY_PHONE_PIN_CLASS } = await import(pathToFileURL(join(dir, 'inventory.mjs')).href);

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
    assert.match(source, /filter\(el => !pinned\.has\(el\) && el\.offsetWidth > 0\)/);
    assert.match(source, /reduce\(\(sum, p\) => sum \+ trayPinBox\(p\.el\)\.w, trayGroupRight\(container\)\)/);
    assert.match(source, /trayPinNotepad\(container\);\s*\n\s*let side/);
    const css = readFileSync(join(root, 'css/ui-themes.css'), 'utf8');
    const rule = css.match(/\.inventory-slot\.tray-notepad-pinned \{[^}]*\}/)?.[0] || '';
    assert.match(rule, /position: sticky/);
    assert.doesNotMatch(rule, /border-radius/);
});

test('the phone slot is found wherever it sits, and a tray without one gives null', () => {
    const ph = slot('phone');
    assert.equal(trayPhoneSlot(strip([slot('key'), ph, slot('note')])), ph);
    assert.equal(trayPhoneSlot(strip([ph, slot('key')])), ph);
    assert.equal(trayPhoneSlot(strip([slot('key'), slot('note')])), null);
    assert.equal(trayPhoneSlot(strip([])), null);
    assert.equal(trayPhoneSlot(null), null);
});

test('the phone pin is wired in after the Notepad and styled as pixel UI', () => {
    assert.equal(TRAY_PHONE_PIN_CLASS, 'tray-phone-pinned');
    assert.match(source, /trayPinnedSlots\(container\)\.some\(p => p\.el === slot\)\) return; \/\/ pinned: always in view/);
    const css = readFileSync(join(root, 'css/ui-themes.css'), 'utf8');
    const rule = css.match(/\.inventory-slot\.tray-phone-pinned \{\s*position: sticky;[^}]*\}/)?.[0] || '';
    assert.match(rule, /position: sticky/);
    assert.doesNotMatch(rule, /border-radius/);
    // a sticky slot rests at its own place until the strip scrolls: the pinned ones are drawn first
    assert.match(css, /#inventory-container > #player-hud-buttons \{ order: -4; \}/);
    assert.match(css, /\.inventory-slot\.tray-notepad-pinned \{ order: -3; \}/);
    assert.match(css, /\.inventory-slot\.tray-phone-pinned \{ order: -2; \}/);
    assert.match(css, /\.inventory-slot\.tray-item-pinned \{ order: -1; \}/);
    const back = css.match(/\.tray-overflows > \.inventory-slot\.tray-phone-pinned \{[^}]*\}/)?.[0] || '';
    assert.match(back, /background-color: var\(--tray-backing\)/);
});
