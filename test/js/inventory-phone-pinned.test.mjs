// The phone is pinned beside the Notepad, so a full tray never scrolls it (and HaX's hints) away.
// Real jsdom DOM with layout numbers stubbed (jsdom has no layout); globals are restored afterwards.
// Covers: phone pinned with a full tray, narrow strip, Notepad left offset unchanged, no phone.
// Run with: node --test test/js/inventory-phone-pinned.test.mjs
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
const dir = mkdtempSync(join(scratchRoot, 'inventory-phone-pinned-'));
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

const { updateTrayOverflow, revealTraySlot, TRAY_NOTEPAD_PIN_CLASS, TRAY_PHONE_PIN_CLASS } =
    await import(pathToFileURL(join(dir, 'inventory.mjs')).href);

const doc = dom.window.document;
const container = doc.getElementById('inventory-container');
const SLOT = 64, MARGIN = 2, PITCH = SLOT + 2 * MARGIN, GROUP = 100;

const num = (el, prop, value) => Object.defineProperty(el, prop, { configurable: true, get: () => value() });
const rectOf = (el, left, width, height = 64) => { el.getBoundingClientRect = () => ({ left: left(), right: left() + width, width, top: 0, height }); };

const group = doc.createElement('div');
group.id = 'player-hud-buttons';
num(group, 'offsetWidth', () => GROUP);
rectOf(group, () => 0, GROUP, 104);

const mkSlot = (type) => {
    const slot = doc.createElement('div');
    slot.className = 'inventory-slot';
    slot.style.marginLeft = `${MARGIN}px`;
    slot.style.marginRight = `${MARGIN}px`;
    const item = doc.createElement('div');
    item.className = 'inventory-item';
    item.scenarioData = { type };
    slot.appendChild(item);
    num(slot, 'offsetWidth', () => SLOT);
    return slot;
};

// Lay the strip out the way the browser would: group first, then the slots in DOM order.
function layout(width) {
    num(container, 'offsetWidth', () => width);
    num(container, 'clientWidth', () => width);
    num(container, 'scrollWidth', () => GROUP + [...container.querySelectorAll(':scope > .inventory-slot')].length * PITCH);
    rectOf(container, () => 0, width);
    [...container.querySelectorAll(':scope > .inventory-slot')].forEach((el, i) => {
        const left = GROUP + MARGIN + i * PITCH;
        num(el, 'offsetLeft', () => left);
        // the pinned slots (sticky) sit at their stuck left, the rest at their scrolled left
        rectOf(el, () => (el.classList.contains(TRAY_NOTEPAD_PIN_CLASS) || el.classList.contains(TRAY_PHONE_PIN_CLASS)
            ? parseFloat(el.style.left) || left : left - container.scrollLeft), SLOT);
    });
}

function fill(types, width) {
    container.replaceChildren(group);
    const slots = types.map(mkSlot);
    container.append(...slots);
    layout(width);
    updateTrayOverflow();
    return slots;
}

const many = (n) => Array.from({ length: n }, () => 'key');

test('full tray: the phone is pinned right of the Notepad and the Notepad stays where it was', () => {
    const [np, ph] = fill(['notepad', 'phone', ...many(12)], 400).slice(0, 2);
    assert.ok(container.classList.contains('tray-overflows'), 'the tray overflows at this width');
    assert.ok(np.classList.contains(TRAY_NOTEPAD_PIN_CLASS));
    assert.ok(ph.classList.contains(TRAY_PHONE_PIN_CLASS));
    // Notepad at the group's edge (unchanged by the phone), phone one box further on
    assert.equal(np.style.left, `${GROUP + MARGIN}px`);
    assert.equal(ph.style.left, `${GROUP + PITCH + MARGIN}px`);
});

test('the phone is pinned wherever it sits among the items, and the others are not', () => {
    const slots = fill([...many(5), 'phone', ...many(5), 'notepad', ...many(3)], 400);
    const ph = slots[5], np = slots[11];
    assert.ok(ph.classList.contains(TRAY_PHONE_PIN_CLASS));
    assert.ok(np.classList.contains(TRAY_NOTEPAD_PIN_CLASS));
    const pinnedCount = slots.filter(s => s.classList.contains(TRAY_PHONE_PIN_CLASS) || s.classList.contains(TRAY_NOTEPAD_PIN_CLASS)).length;
    assert.equal(pinnedCount, 2);
    // order is Notepad then phone regardless of DOM order
    assert.ok(parseFloat(np.style.left) < parseFloat(ph.style.left));
});

test('scrolled to the end: neither pinned slot is hidden under the group, and scrolling slots can be', () => {
    const slots = fill(['notepad', 'phone', ...many(12)], 400);
    container.scrollLeft = 10_000;
    layout(400);
    updateTrayOverflow();
    assert.ok(!slots[0].classList.contains('tray-under-hud'));
    assert.ok(!slots[1].classList.contains('tray-under-hud'));
});

test('narrow strip (390 px): both pinned slots still carry their pins', () => {
    const [np, ph] = fill(['notepad', 'phone', ...many(8)], 390).slice(0, 2);
    assert.ok(np.classList.contains(TRAY_NOTEPAD_PIN_CLASS));
    assert.ok(ph.classList.contains(TRAY_PHONE_PIN_CLASS));
    assert.equal(ph.style.left, `${GROUP + PITCH + MARGIN}px`);
});

test('revealing the phone slot does not scroll the strip (it is pinned, always in view)', () => {
    const slots = fill(['notepad', 'phone', ...many(12)], 400);
    const before = container.scrollLeft;
    revealTraySlot(slots[1]);
    assert.equal(container.scrollLeft, before);
});

test('no phone: the Notepad pins exactly as before and no phone class appears', () => {
    const slots = fill(['notepad', ...many(12)], 400);
    assert.ok(slots[0].classList.contains(TRAY_NOTEPAD_PIN_CLASS));
    assert.equal(slots[0].style.left, `${GROUP + MARGIN}px`);
    assert.equal(slots.filter(s => s.classList.contains(TRAY_PHONE_PIN_CLASS)).length, 0);
});

test('phone but no Notepad: the phone takes the first pinned place', () => {
    const slots = fill(['phone', ...many(12)], 400);
    assert.ok(slots[0].classList.contains(TRAY_PHONE_PIN_CLASS));
    assert.equal(slots[0].style.left, `${GROUP + MARGIN}px`);
});

test('neither pinned item: nothing is pinned and nothing throws', () => {
    const slots = fill(many(12), 400);
    assert.equal(slots.filter(s => s.classList.contains(TRAY_PHONE_PIN_CLASS) || s.classList.contains(TRAY_NOTEPAD_PIN_CLASS)).length, 0);
});

test('repeat updates write no class or left once the pins are set', async () => {
    fill(['notepad', 'phone', ...many(12)], 400);
    await new Promise((r) => setTimeout(r, 30));
    const recs = [];
    const mo = new dom.window.MutationObserver((r) => recs.push(...r));
    mo.observe(container, { attributes: true, subtree: true, attributeFilter: ['class', 'style'] });
    for (let i = 0; i < 5; i++) updateTrayOverflow();
    await new Promise((r) => setTimeout(r, 30));
    mo.disconnect();
    assert.equal(recs.length, 0, `repeat updates queued ${recs.length} records`);
});

// R1 minors 1 and 2: pins follow the tray as items come and go, and never leave a stale class behind.
const PIN_CLASSES = [TRAY_NOTEPAD_PIN_CLASS, TRAY_PHONE_PIN_CLASS];
const pinnedOf = (slots) => slots.filter(s => PIN_CLASSES.some(c => s.classList.contains(c)));

test('a second phone scrolled under the HUD is pinned and shown once the first phone is removed', () => {
    const slots = fill(['notepad', 'phone', 'phone', ...many(12)], 400);
    container.scrollLeft = 10_000;
    layout(400);
    updateTrayOverflow();
    assert.ok(slots[2].classList.contains('tray-under-hud'), 'setup: the second phone is scrolled under the group');
    slots[1].remove();
    layout(400);
    updateTrayOverflow();
    assert.ok(slots[2].classList.contains(TRAY_PHONE_PIN_CLASS), 'the second phone is now the pinned phone');
    assert.ok(!slots[2].classList.contains('tray-under-hud'), 'a pinned slot is never hidden');
});

test('a phone inserted before the pinned one leaves exactly one pinned phone and no stale left', () => {
    const slots = fill(['notepad', ...many(3), 'phone', ...many(8)], 400);
    const old = slots[4];
    assert.ok(old.classList.contains(TRAY_PHONE_PIN_CLASS), 'setup: the first phone is pinned');
    assert.ok(old.style.left, 'setup: it has a stuck left');
    const added = mkSlot('phone');
    slots[1].before(added);
    layout(400);
    updateTrayOverflow();
    const phones = [...container.querySelectorAll(`.${TRAY_PHONE_PIN_CLASS}`)];
    assert.deepEqual(phones, [added]);
    assert.ok(!old.classList.contains(TRAY_PHONE_PIN_CLASS));
    assert.equal(old.style.left, '', 'the old phone slot has no inline left');
    assert.equal(pinnedOf([...container.querySelectorAll(':scope > .inventory-slot')]).length, 2);
});

test('a phone added mid-game then removed leaves the last non-pinned item reachable', () => {
    const slots = fill(['notepad', ...many(12)], 400);
    const last = slots[slots.length - 1];
    const added = mkSlot('phone');
    slots[1].before(added);
    layout(400);
    updateTrayOverflow();
    assert.ok(added.classList.contains(TRAY_PHONE_PIN_CLASS));
    added.remove();
    layout(400);
    updateTrayOverflow();
    assert.deepEqual(pinnedOf([...container.querySelectorAll(':scope > .inventory-slot')]), [slots[0]]);
    container.scrollLeft = GROUP + 13 * PITCH - 400; // the browser's end stop (scrollWidth - width)
    layout(400);
    updateTrayOverflow();
    assert.ok(!last.classList.contains('tray-under-hud'), 'the last item is shown at the end of the strip');
    assert.ok(!last.style.left, 'no pinned left on it');
});
