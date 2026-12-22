// Phone playtest (pi1): empty parts of the inventory strip swallowed floor and doorway taps. At 844x390
// the strip is 624x108; a tap on a doorway at its top edge, in the 20px band above the slots, did nothing.
// - the strip takes no pointer events; its controls (slots, the avatar, its ring, health) take them back;
// - the slot row, gaps included, is one control (a ::before band inventory.js places), so a near miss
//   between two slots does nothing rather than walk, and a swipe or wheel there scrolls the strip;
// - a mouse over a full tray's classic scrollbar turns the strip's events back on, so it can be dragged.
// Run with: node test/js/inventory-strip-taps.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const cssDir = join(js, '../css');
const dir = mkdtempSync(join(tmpdir(), 'inventory-strip-taps-'));
const stub = (out, code) => writeFileSync(join(dir, out), code);
stub('rooms-stub.mjs', 'export const rooms = {};');
stub('ink-stub.mjs', 'export default class InkEngine {}');
stub('config-stub.mjs', "export const CSRF_TOKEN = 'x';");
stub('info-label-stub.mjs', 'export function setHudLabel() {} export function clearHudLabel() {}');
stub('guard-stub.mjs', 'export function inventoryBlockedByForcedMinigame() { return false; }');
stub('consumables-stub.mjs', 'export function markObjectConsumed() {}');
let code = readFileSync(join(js, 'systems/inventory.js'), 'utf8');
for (const [a, b] of [
    ["'../core/rooms.js'", "'./rooms-stub.mjs'"],
    ["'./ink/ink-engine.js'", "'./ink-stub.mjs'"],
    ["'../config.js'", "'./config-stub.mjs'"],
    ["'../ui/info-label.js'", "'./info-label-stub.mjs'"],
    ["'./forced-minigame-guard.js'", "'./guard-stub.mjs'"],
    ["'./consumables.js'", "'./consumables-stub.mjs'"],
]) {
    assert.ok(code.includes(a), `inventory.js no longer imports ${a}`);
    code = code.replace(a, b);
}
writeFileSync(join(dir, 'inventory.mjs'), code);

const dom = new JSDOM('<!doctype html><html><body><div id="inventory-container" class="pixel-scroll"></div></body></html>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
const inv = await import(pathToFileURL(join(dir, 'inventory.mjs')).href);

const define = (el, props) => {
    for (const [k, v] of Object.entries(props)) Object.defineProperty(el, k, { configurable: true, get: () => v });
};

// The strip at 844x390 with Punch and Block (zoom 1): 624 wide, 108 tall, 20px padding, the 252px group,
// its 16px margin, then 68px slots (64 + 2px borders) with 2px margins, centred: y 20..88, pitch 72.
const SLOT_TOP = 20;
const SLOT_H = 68;
function layStrip({ slots, scrollLeft = 0 }) {
    const c = document.getElementById('inventory-container');
    c.innerHTML = '';
    c.className = 'pixel-scroll';
    let left = scrollLeft;
    define(c, { offsetWidth: 624, clientWidth: 624, offsetHeight: 108, clientHeight: 108, scrollWidth: 2000 });
    Object.defineProperty(c, 'scrollLeft', { configurable: true, get: () => left, set: (v) => { left = v; } });
    c.style.paddingLeft = '20px';
    const group = document.createElement('div');
    group.id = 'player-hud-buttons';
    group.style.left = '-20px';
    define(group, { offsetWidth: 252 });
    c.appendChild(group);
    for (let i = 0; i < slots; i++) {
        const s = document.createElement('div');
        s.className = 'inventory-slot';
        s.style.marginRight = '2px';
        define(s, { offsetLeft: 290 + i * 72, offsetTop: SLOT_TOP, offsetWidth: 68, offsetHeight: SLOT_H });
        c.appendChild(s);
    }
    return c;
}
const px = (c, name) => parseFloat(c.style.getPropertyValue(name));
const inBand = (c, x, y) => {
    const l = px(c, '--tray-row-left'), t = px(c, '--tray-row-top');
    return x >= l && x <= l + px(c, '--tray-row-width') && y >= t && y <= t + px(c, '--tray-row-height');
};

// Pull the declarations of every rule with this exact selector list out of a stylesheet
function ruleBody(css, selector) {
    const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const all = [...css.matchAll(new RegExp(`(?:^|\\})\\s*${esc}\\s*\\{([^}]*)\\}`, 'gm'))];
    return all.length ? all.map(m => m[1]).join('\n') : null;
}

test('the strip takes no pointer events; its controls and the slot-row band take them back', () => {
    const hud = readFileSync(join(cssDir, 'hud.css'), 'utf8');
    assert.match(ruleBody(hud, '#inventory-container') ?? '', /pointer-events:\s*none/, 'the strip lets taps through');
    const controls = ruleBody(hud, `#inventory-container .inventory-slot,
#inventory-container #player-hud-buttons .hud-button,
#inventory-container #player-hud-buttons::before,
#inventory-container #health-ui-container`);
    assert.match(controls ?? '', /pointer-events:\s*auto/, 'slots, the avatar, its ring and health still take taps');
    const band = ruleBody(hud, '#inventory-container::before');
    assert.match(band ?? '', /pointer-events:\s*auto/);
    assert.match(band ?? '', /position:\s*absolute/);
    for (const v of ['left', 'top', 'width', 'height']) {
        assert.match(band ?? '', new RegExp(`${v}:\\s*var\\(--tray-row-${v}, 0px\\)`), `the band's ${v} comes from inventory.js`);
    }
    assert.match(ruleBody(hud, '#inventory-container.tray-bar-hover') ?? '', /pointer-events:\s*auto/);
    // No other stylesheet turns the whole strip back on, and the ring rule that set none is outranked
    for (const f of ['inventory.css', 'ui-themes.css']) {
        const css = readFileSync(join(cssDir, f), 'utf8');
        for (const m of css.matchAll(/([^{}]*#inventory-container[^{}]*)\{([^}]*)\}/g)) {
            if (/pointer-events:\s*auto/.test(m[2])) assert.fail(`${f}: ${m[1].trim()} turns pointer events back on`);
        }
    }
    const themes = readFileSync(join(cssDir, 'ui-themes.css'), 'utf8');
    assert.ok(ruleBody(themes, '[data-ui-theme] #player-hud-buttons::before') !== null,
        'the ring rule is still [data-ui-theme] #player-hud-buttons::before (one id), which two ids outrank');
});

test('trayRowBand: the slot row from the group\'s edge to the last slot\'s margin, slot top to bottom', () => {
    assert.equal(inv.trayRowBand({ slots: [] }), null);
    assert.equal(inv.trayRowBand({ slots: [{ left: 0, top: 0, width: 0, height: 0 }] }), null, 'nothing laid out');
    const slots = [0, 1, 2].map(i => ({ left: 290 + i * 72, top: SLOT_TOP, width: 68, height: SLOT_H, marginRight: 2 }));
    assert.deepEqual(inv.trayRowBand({ slots, scrollLeft: 0, groupRight: 252 }),
        { left: 252, top: SLOT_TOP, width: 290 + 2 * 72 + 68 + 2 - 252, height: SLOT_H });
    // A full tray scrolled on: the band still starts at the group's stuck edge, in content coordinates
    const full = [0, 1, 2, 3, 4, 5, 6].map(i => ({ left: 290 + i * 72, top: SLOT_TOP, width: 68, height: SLOT_H, marginRight: 2 }));
    const b = inv.trayRowBand({ slots: full, scrollLeft: 144, groupRight: 252 });
    assert.equal(b.left, 396);
    assert.equal(b.left + b.width, 290 + 6 * 72 + 70);
    // Scrolled past the end of the row: no band
    assert.equal(inv.trayRowBand({ slots, scrollLeft: 400, groupRight: 252 }), null);
});

for (const [name, slots] of [['a tray that fits', 3], ['a full tray', 7]]) {
    test(`${name}: the band above the slots and the space past them are open, the gaps are not`, () => {
        const c = layStrip({ slots });
        inv.updateTrayOverflow();
        assert.equal(c.classList.contains(inv.TRAY_OVERFLOW_CLASS), slots === 7, 'the layout is the state named');
        // The playtest tap: x 423 (over the second slot's column), the strip's top edge
        assert.equal(inBand(c, 423, 0), false, 'a tap above the slots reaches the game');
        assert.equal(inBand(c, 423, SLOT_TOP - 1), false);
        assert.equal(inBand(c, 423, SLOT_TOP + SLOT_H + 1), false, 'and below them');
        // A near miss in the 4px between slots 0 and 1 (290+68 .. 362) is caught
        assert.equal(inBand(c, 360, SLOT_TOP + 30), true, 'a slot gap does not walk');
        // The portrait group's empty corner, level with the slots
        assert.equal(inBand(c, 200, SLOT_TOP + 10), false, 'the group\'s empty corner is open');
        const end = 290 + (slots - 1) * 72 + 70;
        assert.equal(inBand(c, end - 1, SLOT_TOP + 30), true);
        assert.equal(inBand(c, end + 2, SLOT_TOP + 30), false, 'past the last slot is open');
    });
}

test('the band follows the scroll: it starts at the group\'s stuck edge whatever the scroll', () => {
    const c = layStrip({ slots: 9, scrollLeft: 216 });
    inv.updateTrayOverflow();
    assert.ok(c.scrollLeft > 0, 'scrolled on (snapped to a whole window)');
    assert.equal(px(c, '--tray-row-left'), c.scrollLeft + 252);
    c.scrollLeft = 0;
    inv.updateTrayOverflow();
    assert.equal(px(c, '--tray-row-left'), 252);
});

test('a mouse over a full tray\'s classic scrollbar lets it be dragged; touch and the rest of the strip do not', () => {
    assert.equal(inv.pointOnTrayScrollbar({ left: 0, right: 624, bottom: 390 }, 14, 300, 380), true);
    assert.equal(inv.pointOnTrayScrollbar({ left: 0, right: 624, bottom: 390 }, 14, 300, 370), false);
    assert.equal(inv.pointOnTrayScrollbar({ left: 0, right: 624, bottom: 390 }, 0, 300, 389), false, 'no classic bar');

    const c = layStrip({ slots: 9 });
    define(c, { offsetHeight: 122, clientHeight: 108 });   // a 14px classic bar
    c.getBoundingClientRect = () => ({ left: 0, right: 624, top: 268, bottom: 390, width: 624, height: 122 });
    inv.updateTrayOverflow();
    assert.ok(c.classList.contains(inv.TRAY_OVERFLOW_CLASS));
    const move = (props) => inv.trayBarHoverMove(c, { pointerType: 'mouse', buttons: 0, ...props });
    const on = () => c.classList.contains(inv.TRAY_BAR_HOVER_CLASS);
    move({ clientX: 300, clientY: 384 });
    assert.equal(on(), true, 'over the bar: the strip takes events');
    move({ clientX: 300, clientY: 384, buttons: 1 });
    move({ clientX: 300, clientY: 200, buttons: 1 });
    assert.equal(on(), true, 'a drag that leaves the bar keeps it');
    move({ clientX: 300, clientY: 280 });
    assert.equal(on(), false, 'off the bar, the band above the slots is open again');
    inv.trayBarHoverMove(c, { pointerType: 'touch', buttons: 0, clientX: 300, clientY: 384 });
    assert.equal(on(), false, 'touch never turns it on');

    // A tray that fits has no bar to drag: the class is dropped
    move({ clientX: 300, clientY: 384 });
    assert.equal(on(), true);
    const fits = layStrip({ slots: 3 });
    define(fits, { offsetHeight: 108, clientHeight: 108 });
    inv.updateTrayOverflow();
    assert.equal(fits.classList.contains(inv.TRAY_BAR_HOVER_CLASS), false);
    move({ clientX: 300, clientY: 384 });
    assert.equal(on(), false);
});
