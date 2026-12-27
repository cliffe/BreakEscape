// Items a scenario opts in ("trayPinned": true, the lodge's laptop) are pinned right of the phone,
// so a full tray never pushes them into the "+N" overflow. Capped at two, and only as many as leave
// a slot of the strip to scroll. Real jsdom DOM with layout numbers stubbed; globals restored after.
// Run with: node test/js/inventory-item-pinned.test.mjs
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
const dir = mkdtempSync(join(scratchRoot, 'inventory-item-pinned-'));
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

const { updateTrayOverflow, revealTraySlot, refreshInventoryTray, trayItemPinCount, TRAY_NOTEPAD_PIN_CLASS, TRAY_PHONE_PIN_CLASS,
    TRAY_ITEM_PIN_CLASS, TRAY_MAX_ITEM_PINS } = await import(pathToFileURL(join(dir, 'inventory.mjs')).href);

const doc = dom.window.document;
dom.window.lockRef = (d) => d?.id || d?.type || ''; // createItemIdentifier's helper (refreshInventoryTray)
const container = doc.getElementById('inventory-container');
const SLOT = 64, MARGIN = 2, PITCH = SLOT + 2 * MARGIN, GROUP = 100;
const PINS = [TRAY_NOTEPAD_PIN_CLASS, TRAY_PHONE_PIN_CLASS, TRAY_ITEM_PIN_CLASS];

const num = (el, prop, value) => Object.defineProperty(el, prop, { configurable: true, get: () => value() });
const rectOf = (el, left, width, height = 64) => { el.getBoundingClientRect = () => ({ left: left(), right: left() + width, width, top: 0, height }); };

const group = doc.createElement('div');
group.id = 'player-hud-buttons';
num(group, 'offsetWidth', () => GROUP);
rectOf(group, () => 0, GROUP, 104);

// spec: 'key', 'notepad', 'phone', or { type, trayPinned, hidden }
const mkSlot = (spec) => {
    const s = typeof spec === 'string' ? { type: spec } : spec;
    const slot = doc.createElement('div');
    slot.className = 'inventory-slot';
    if (s.hidden) slot.classList.add('tray-hidden');
    slot.style.marginLeft = `${MARGIN}px`;
    slot.style.marginRight = `${MARGIN}px`;
    const item = doc.createElement('div');
    item.className = 'inventory-item';
    const { hidden, ...data } = s;
    item.scenarioData = data;
    slot.appendChild(item);
    num(slot, 'offsetWidth', () => (s.hidden ? 0 : SLOT));
    return slot;
};
const laptop = (extra = {}) => ({ type: 'laptop', trayPinned: true, ...extra });

// Lay the strip out the way the browser would with the CSS order: group, then the pinned slots
// (Notepad, phone, opted-in items), then the rest in DOM order. Pinned slots sit at their stuck left.
function layout(width) {
    num(container, 'offsetWidth', () => width);
    num(container, 'clientWidth', () => width);
    const all = [...container.querySelectorAll(':scope > .inventory-slot')].filter(el => !el.classList.contains('tray-hidden'));
    const rank = (el) => { const i = PINS.findIndex(c => el.classList.contains(c)); return i < 0 ? 3 : i; };
    const shown = all.map((el, i) => ({ el, i })).sort((a, b) => rank(a.el) - rank(b.el) || a.i - b.i).map(o => o.el);
    num(container, 'scrollWidth', () => GROUP + shown.length * PITCH);
    rectOf(container, () => 0, width);
    shown.forEach((el, i) => {
        const left = GROUP + MARGIN + i * PITCH;
        num(el, 'offsetLeft', () => left);
        rectOf(el, () => (PINS.some(c => el.classList.contains(c)) ? parseFloat(el.style.left) || left : left - container.scrollLeft), SLOT);
    });
}

// Two passes: the first sets the pin classes, the second reads the laid-out order (as the observer would)
function settle(width) {
    layout(width); updateTrayOverflow();
    layout(width); updateTrayOverflow();
}

function fill(specs, width) {
    container.replaceChildren(group);
    const slots = specs.map(mkSlot);
    container.append(...slots);
    settle(width);
    return slots;
}

const many = (n) => Array.from({ length: n }, () => 'key');
const itemPinned = (slots) => slots.filter(s => s.classList.contains(TRAY_ITEM_PIN_CLASS));
const moreText = () => doc.getElementById('inventory-more')?.querySelector('.tray-more-count')?.textContent;

test('trayItemPinCount: the cap, then the room, keeping one slot to scroll', () => {
    assert.equal(TRAY_MAX_ITEM_PINS, 2);
    assert.equal(trayItemPinCount({ wanted: 1, room: NaN, pitch: 68 }), 1, 'not laid out: the cap only');
    assert.equal(trayItemPinCount({ wanted: 5, room: NaN, pitch: 68 }), 2);
    assert.equal(trayItemPinCount({ wanted: 3, room: 560, pitch: 68 }), 2, 'room for 8: capped at 2');
    assert.equal(trayItemPinCount({ wanted: 2, room: 186, pitch: 68 }), 1, 'room for 2: one pinned, one scrolls');
    assert.equal(trayItemPinCount({ wanted: 2, room: 100, pitch: 68 }), 0, 'room for 1: nothing pinned');
    assert.equal(trayItemPinCount({ wanted: 0, room: 560, pitch: 68 }), 0);
});

test('a full tray (844 px): the opted-in laptop picked up late is pinned right of the phone', () => {
    const slots = fill(['notepad', 'phone', ...many(14), laptop()], 844);
    const [np, ph, lt] = [slots[0], slots[1], slots[16]];
    assert.ok(container.classList.contains('tray-overflows'), 'the tray overflows');
    assert.ok(lt.classList.contains(TRAY_ITEM_PIN_CLASS));
    assert.equal(np.style.left, `${GROUP + MARGIN}px`, 'the Notepad stays where it was');
    assert.equal(ph.style.left, `${GROUP + PITCH + MARGIN}px`, 'the phone stays where it was');
    assert.equal(lt.style.left, `${GROUP + 2 * PITCH + MARGIN}px`, 'the laptop sits one box right of the phone');
    container.scrollLeft = 10_000;
    settle(844);
    assert.ok(!lt.classList.contains('tray-under-hud'), 'scrolled to the end, the laptop is still shown');
});

test('the "+N" counts only the slots that scroll: the pinned laptop is never in it', () => {
    fill(['notepad', 'phone', ...many(14), laptop()], 844);
    // start = group + three pinned boxes; k whole pitches fit before the cue (44 + 4)
    const k = Math.floor((844 - 48 - (GROUP + 3 * PITCH)) / PITCH);
    assert.equal(moreText(), `+${14 - k}`);
    fill(['notepad', 'phone', ...many(14), { type: 'laptop' }], 844);
    const k0 = Math.floor((844 - 48 - (GROUP + 2 * PITCH)) / PITCH);
    assert.equal(moreText(), `+${15 - k0}`, 'not opted in: the laptop scrolls and counts');
});

test('opt-in only: a laptop without trayPinned, or with it false, is not pinned', () => {
    assert.equal(itemPinned(fill(['notepad', 'phone', ...many(12), { type: 'laptop' }], 844)).length, 0);
    assert.equal(itemPinned(fill(['notepad', 'phone', ...many(12), laptop({ trayPinned: false })], 844)).length, 0);
});

test('several opted-in items: at most two are pinned, in strip order', () => {
    const slots = fill(['notepad', 'phone', laptop(), ...many(6), laptop({ type: 'notebook' }), laptop({ type: 'revolver' }), ...many(4)], 1280);
    assert.deepEqual(itemPinned(slots), [slots[2], slots[9]]);
    assert.ok(parseFloat(slots[2].style.left) < parseFloat(slots[9].style.left));
});

test('a narrow strip pins only as many as leave a slot to scroll', () => {
    // 470 px: group 100 + Notepad + phone (136) + cue 48 leaves 186 px, two slots: one pinned
    const slots = fill(['notepad', 'phone', laptop(), laptop({ type: 'notebook' }), ...many(6)], 470);
    assert.deepEqual(itemPinned(slots), [slots[2]]);
    // 400 px leaves one slot: it scrolls, nothing is pinned
    assert.equal(itemPinned(fill(['notepad', 'phone', laptop(), ...many(6)], 400)).length, 0);
});

test('a slot hidden by a tray rule is not pinned; the next opted-in one is', () => {
    const slots = fill(['notepad', 'phone', laptop({ hidden: true }), ...many(6), laptop({ type: 'notebook' })], 844);
    assert.deepEqual(itemPinned(slots), [slots[9]]);
});

test('revealing a pinned item does not scroll the strip', () => {
    const slots = fill(['notepad', 'phone', ...many(14), laptop()], 844);
    container.scrollLeft = 0;
    settle(844);
    const before = container.scrollLeft;
    revealTraySlot(slots[16]);
    assert.equal(container.scrollLeft, before);
});

test('an item that stops being pinned drops its class and left', () => {
    const slots = fill(['notepad', 'phone', ...many(12), laptop()], 844);
    const lt = slots[14];
    assert.ok(lt.classList.contains(TRAY_ITEM_PIN_CLASS));
    lt.querySelector('.inventory-item').scenarioData.trayPinned = false;
    settle(844);
    assert.ok(!lt.classList.contains(TRAY_ITEM_PIN_CLASS));
    assert.equal(lt.style.left, '');
});

test('the tray item pin is styled sticky after the phone', () => {
    const css = readFileSync(join(root, 'css/ui-themes.css'), 'utf8');
    const rule = css.match(/> \.inventory-slot\.tray-item-pinned \{\s*position: sticky;[^}]*\}/)?.[0] || '';
    assert.match(rule, /z-index: 3/);
    assert.match(css, /\.tray-overflows > \.inventory-slot\.tray-item-pinned \{\s*background-color: var\(--tray-backing\);/);
});

test('a pinned laptop desktop picked up last moves once, before the first unpinned slot, keeping focus', () => {
    const slots = fill(['notepad', 'phone', ...many(12), laptop({ laptopDesktop: true })], 844);
    const lt = slots[14];
    lt.firstChild.tabIndex = 0;
    lt.firstChild.focus();
    assert.equal(doc.activeElement, lt.firstChild);
    let moves = 0;
    const insert = container.insertBefore;
    container.insertBefore = function (...args) { moves++; return insert.apply(this, args); };
    dom.window.inventory = { items: slots.map(s => s.querySelector('.inventory-item')) };
    try {
        refreshInventoryTray();
        assert.equal(lt.nextElementSibling, slots[2], 'before the first unpinned slot (Tab and "All items" order)');
        assert.equal(doc.activeElement, lt.firstChild, 'focus kept');
        assert.equal(moves, 1);
        refreshInventoryTray();
        assert.equal(moves, 1, 'a second refresh does not move it');
    } finally {
        container.insertBefore = insert;
        delete dom.window.inventory;
    }
});

test('a refresh leaves a pinned laptop desktop already in place where it is (no node move, so focus stays)', async () => {
    const slots = fill(['notepad', 'phone', laptop({ laptopDesktop: true }), ...many(12)], 844);
    const lt = slots[2];
    assert.ok(lt.classList.contains(TRAY_ITEM_PIN_CLASS));
    dom.window.inventory = { items: slots.map(s => s.querySelector('.inventory-item')) };
    await new Promise((r) => setTimeout(r, 30));
    const recs = [];
    const mo = new dom.window.MutationObserver((r) => recs.push(...r.filter(x => x.type === 'childList' && x.target === container)));
    mo.observe(container, { childList: true });
    refreshInventoryTray();
    refreshInventoryTray();
    await new Promise((r) => setTimeout(r, 30));
    mo.disconnect();
    delete dom.window.inventory;
    assert.equal(recs.length, 0, 'the pinned laptop slot was moved');
    // not opted in: the laptop desktop still moves to the start of the scrolling slots, as before
    const plain = fill(['notepad', 'phone', ...many(12), { type: 'laptop' }], 844);
    plain[14].querySelector('.inventory-item').scenarioData.laptopDesktop = true;
    dom.window.inventory = { items: plain.map(s => s.querySelector('.inventory-item')) };
    refreshInventoryTray();
    delete dom.window.inventory;
    assert.equal(container.querySelectorAll(':scope > .inventory-slot')[2], plain[14]);
});
