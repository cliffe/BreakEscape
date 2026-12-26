// Phone playtest (pi1): empty parts of the inventory strip swallowed floor and doorway taps. At 844x390
// the strip is 624x108; a tap on a doorway at its top edge, in the 20px band above the slots, did nothing.
// - the strip takes no pointer events; its controls (slots, the avatar, its ring, and health on a mouse screen) take them back;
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
import { autoPixelScale } from '../../public/break_escape/js/utils/pixel-scale.js';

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
    c.style.paddingRight = '20px';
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
#inventory-container #player-hud-buttons::before`);
    assert.match(controls ?? '', /pointer-events:\s*auto/, 'slots, the avatar and its ring still take taps');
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

test('health takes the pointer only on a mouse screen and in the portrait group: not when fixed above the strip at 480px and less', () => {
    const hud = readFileSync(join(cssDir, 'hud.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const scoped = [...hud.matchAll(/@media\s*\(min-width:\s*481px\)\s*and\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)\s*\{\s*#inventory-container #health-ui-container\s*\{([^}]*)\}\s*\}/g)];
    assert.equal(scoped.length, 1);
    assert.match(scoped[0][1], /pointer-events:\s*auto/);
    // and no rule outside that query gives it back
    const rest = hud.replace(scoped[0][0], '');
    for (const m of rest.matchAll(/([^{}]*#health-ui-container[^{}]*)\{([^}]*)\}/g)) {
        assert.doesNotMatch(m[2], /pointer-events:\s*auto/, m[1].trim());
    }
    const themes = readFileSync(join(cssDir, 'ui-themes.css'), 'utf8');
    // the same rule covers small phones held sideways (P131), where hud.css's 481px query also
    // matches: the fixed box drops its taps itself, and [data-ui-theme] outranks that query
    const fixed = themes.match(/@media \(max-width: 480px\), \(orientation: landscape\)[^{]*\{[\s\S]*?#health-ui-container \{([^}]*)\}/);
    assert.ok(fixed, 'the breakpoint the query complements');
    assert.match(fixed[1], /position:\s*fixed/);
    assert.match(fixed[1], /pointer-events:\s*none/);
});

test('the band sits under the slots whatever their style, and the gutter cover under the cue', () => {
    const hud = readFileSync(join(cssDir, 'hud.css'), 'utf8');
    assert.match(ruleBody(hud, '#inventory-container::before'), /z-index:\s*-1\s*;/);
    const strip = ruleBody(hud, '#inventory-container');
    assert.match(strip, /position:\s*fixed/);
    assert.match(strip, /z-index:\s*\d/, 'a stacking context, so -1 stays above its background');
    const gutter = hud.match(/#inventory-gutter\s*\{([^}]*)\}/)?.[1] ?? '';
    assert.match(gutter, /position:\s*fixed/);
    assert.match(gutter, /z-index:\s*1000\s*;/);
});

test('trayRowBand: the slot row from the group\'s edge to the last slot\'s margin, slot top to bottom', () => {
    assert.equal(inv.trayRowBand({ slots: [] }), null);
    assert.equal(inv.trayRowBand({ slots: [{ left: 0, top: 0, width: 0, height: 0 }] }), null, 'nothing laid out');
    const slots = [0, 1, 2].map(i => ({ left: 290 + i * 72, top: SLOT_TOP, width: 68, height: SLOT_H, marginRight: 2 }));
    assert.deepEqual(inv.trayRowBand({ slots, scrollLeft: 0, groupRight: 252 }),
        { left: 252, top: SLOT_TOP - 4, width: 290 + 2 * 72 + 68 + 2 - 252, height: SLOT_H + 8 });
    assert.equal(inv.TRAY_ROW_SLOP, 4);
    // The slop is clamped to the strip
    const tight = inv.trayRowBand({ slots: [{ left: 0, top: 2, width: 68, height: 68 }], clientHeight: 71 });
    assert.deepEqual([tight.top, tight.height], [0, 71]);
    // A full tray: the whole visible width, down to the strip's bottom
    const full = [0, 1, 2, 3, 4, 5, 6].map(i => ({ left: 290 + i * 72, top: SLOT_TOP, width: 68, height: SLOT_H, marginRight: 2 }));
    const over = { slots: full, overflow: true, groupRight: 252, clientWidth: 500, clientHeight: 108, paddingRight: 20 };
    assert.deepEqual(inv.trayRowBand({ ...over, scrollLeft: 144 }), { left: 144, top: SLOT_TOP - 4, width: 500, height: 92 });
    // and never past the content's end (last slot's margin plus the padding), so scrollWidth cannot grow
    const end = inv.trayRowBand({ ...over, scrollLeft: 400 });
    assert.equal(end.left + end.width, 290 + 6 * 72 + 70 + 20);
    // Scrolled past the end of the row: no band
    assert.equal(inv.trayRowBand({ slots, scrollLeft: 400, groupRight: 252 }), null);
});

for (const [name, slots] of [['a tray that fits', 3], ['a full tray', 7]]) {
    test(`${name}: the band above the slots and the space past them are open, the gaps are not`, () => {
        const full = slots === 7;
        const c = layStrip({ slots });
        inv.updateTrayOverflow();
        assert.equal(c.classList.contains(inv.TRAY_OVERFLOW_CLASS), full, 'the layout is the state named');
        // The playtest tap: x 423 (over the second slot's column), the strip's top edge
        assert.equal(inBand(c, 423, 0), false, 'a tap above the slots reaches the game');
        assert.equal(inBand(c, 423, SLOT_TOP - 5), false);
        // Just over the slot's edge, above or below, does not walk
        assert.equal(inBand(c, 423, SLOT_TOP - 3), true);
        assert.equal(inBand(c, 423, SLOT_TOP + SLOT_H + 3), true);
        // Under the slop: open while the tray fits, caught down to the strip's edge while it overflows
        assert.equal(inBand(c, 423, SLOT_TOP + SLOT_H + 6), full);
        assert.equal(inBand(c, 423, 107), full);
        // A near miss in the 4px between slots 0 and 1 (290+68 .. 362) is caught
        assert.equal(inBand(c, 360, SLOT_TOP + 30), true, 'a slot gap does not walk');
        // The portrait group's empty corner, level with the slots: its dark backing on a full tray
        assert.equal(inBand(c, 200, SLOT_TOP + 10), full);
        if (!full) {
            const end = 290 + (slots - 1) * 72 + 70;
            assert.equal(inBand(c, end - 1, SLOT_TOP + 30), true);
            assert.equal(inBand(c, end + 2, SLOT_TOP + 30), false, 'past the last slot is open');
        }
    });
}

test('a full tray: the band follows the scroll and never widens the strip, to the last snap position', () => {
    const c = layStrip({ slots: 9, scrollLeft: 216 });
    const contentEnd = 290 + 8 * 72 + 70 + 20;
    define(c, { scrollWidth: contentEnd });
    inv.updateTrayOverflow();
    assert.ok(c.scrollLeft > 0, 'scrolled on (snapped to a whole window)');
    assert.equal(px(c, '--tray-row-left'), c.scrollLeft);
    assert.equal(px(c, '--tray-row-width'), 624);
    // The last snap position, and the very end of the content
    for (const left of [contentEnd - 624 - 20, contentEnd - 624]) {
        c.scrollLeft = left;
        inv.updateTrayOverflow();
        assert.ok(px(c, '--tray-row-left') + px(c, '--tray-row-width') <= contentEnd, 'no wider than the content');
        assert.ok(px(c, '--tray-row-left') + px(c, '--tray-row-width') >= c.scrollLeft + 624 - 0.5, 'reaches the visible edge');
    }
});

test('the "more" cue\'s gutter is covered on a full tray, from the band\'s top to the strip\'s bottom', () => {
    const c = layStrip({ slots: 9 });
    define(c, { offsetWidth: 624, clientWidth: 556 });
    c.getBoundingClientRect = () => ({ left: 0, right: 624, top: 282, bottom: 390, width: 624, height: 108 });
    inv.updateTrayOverflow();
    const g = document.getElementById('inventory-gutter');
    assert.ok(g && !g.hidden);
    assert.deepEqual([g.style.left, g.style.top, g.style.width, g.style.height], ['556px', '298px', '68px', '92px']);
    assert.equal(document.querySelectorAll('#inventory-gutter').length, 1);
    const fits = layStrip({ slots: 3 });
    define(fits, { offsetWidth: 624, clientWidth: 624 });
    inv.updateTrayOverflow();
    assert.equal(g.hidden, true, 'a tray that fits has no gutter');
});

test('the "more" cue counts the slots out of view ("+5"), and shows no count once the tray fits', () => {
    const c = layStrip({ slots: 9 });
    define(c, { offsetWidth: 624, clientWidth: 556 });
    c.getBoundingClientRect = () => ({ left: 0, right: 624, top: 282, bottom: 390, width: 624, height: 108 });
    inv.updateTrayOverflow();
    const more = document.getElementById('inventory-more');
    // 9 slots, 4 fit beside the portrait group (trayLayoutSnap): 5 out of view, whatever the scroll
    assert.equal(more.dataset.count, '5');
    assert.equal(more.querySelector('.tray-more-count').textContent, '+5');
    assert.equal(more.getAttribute('aria-label'), 'All items, 5 more', 'the name includes the visible count');
    c.scrollLeft = 72 * 5;
    inv.updateTrayOverflow();
    assert.equal(more.dataset.count, '5', 'the count does not change with the scroll');
    const fits = layStrip({ slots: 3 });
    define(fits, { offsetWidth: 624, clientWidth: 624 });
    inv.updateTrayOverflow();
    assert.equal(more.hidden, true, 'a tray that fits shows no cue');
});

test('watchTrayOverflow: the bar hover drops when the mouse leaves the window or a finger or pen presses', () => {
    const c = layStrip({ slots: 9 });
    inv.watchTrayOverflow(c);
    const on = () => c.classList.contains(inv.TRAY_BAR_HOVER_CLASS);
    const fire = (type, props) => {
        const e = new dom.window.Event(type, { bubbles: true });
        for (const [k, v] of Object.entries(props)) Object.defineProperty(e, k, { get: () => v });
        document.body.dispatchEvent(e);
    };
    const hover = () => c.classList.add(inv.TRAY_BAR_HOVER_CLASS);
    hover();
    fire('mouseout', { relatedTarget: document.body, buttons: 0 });
    assert.equal(on(), true, 'moving between elements keeps it');
    fire('mouseout', { relatedTarget: null, buttons: 1 });
    assert.equal(on(), true, 'a drag keeps it');
    fire('mouseout', { relatedTarget: null, buttons: 0 });
    assert.equal(on(), false, 'out of the window');
    hover();
    fire('pointerdown', { pointerType: 'mouse' });
    assert.equal(on(), true);
    for (const pointerType of ['touch', 'pen']) {
        hover();
        fire('pointerdown', { pointerType });
        assert.equal(on(), false, pointerType);
    }
});

test('a health style or theme switch places the band again', () => {
    const c = layStrip({ slots: 3 });
    const frames = [];
    globalThis.requestAnimationFrame = (fn) => frames.push(fn);
    inv.watchTrayOverflow(c);
    inv.updateTrayOverflow();
    assert.equal(px(c, '--tray-row-left'), 252);
    define(c.querySelector('#player-hud-buttons'), { offsetWidth: 218 }); // hearts to bar
    window.dispatchEvent(new dom.window.CustomEvent('be:display-settings-changed'));
    assert.equal(px(c, '--tray-row-left'), 252, 'not before the styles apply');
    frames.splice(0).forEach(fn => fn());
    assert.equal(px(c, '--tray-row-left'), 218);
});

test('a HUD size change or a resize across a zoom step moves the gutter cover and the "more" cue with the strip', () => {
    // main.js's own applyPixelPerfectScale, run against the real tray
    const main = readFileSync(join(js, 'main.js'), 'utf8');
    const src = main.match(/const applyPixelPerfectScale = \(\) => \{[\s\S]*?\n    \};/)?.[0];
    assert.ok(src, 'applyPixelPerfectScale not found in main.js');
    const root = document.documentElement.style;
    const zoom = () => parseFloat(root.getPropertyValue('--hud-zoom')) || 1;
    const game = document.createElement('div');
    game.id = 'game-container';
    document.body.appendChild(game);
    let view = [2560, 1440];
    let hudStep = 0;
    Object.defineProperty(game, 'clientWidth', { configurable: true, get: () => view[0] });
    Object.defineProperty(game, 'clientHeight', { configurable: true, get: () => view[1] });
    window.game = { scale: { width: 0, height: 0, resize() {}, setZoom() {} }, canvas: document.createElement('canvas') };
    window.updateTrayOverflow = inv.updateTrayOverflow;
    const apply = new Function('getDisplaySettings', 'autoPixelScale', 'window', 'document', 'console',
        `${src} return applyPixelPerfectScale;`)(() => ({ zoomStep: 0, hudStep }), autoPixelScale, window, document, console);

    const c = layStrip({ slots: 9 });
    define(c, { offsetWidth: 624, clientWidth: 556 });
    c.getBoundingClientRect = () => {
        const z = zoom();
        return { left: 0, right: 624 * z, top: view[1] - 108 * z, bottom: view[1], width: 624 * z, height: 108 * z };
    };
    const check = (z, why) => {
        assert.equal(zoom(), z, why);
        const g = document.getElementById('inventory-gutter');
        assert.deepEqual([g.style.left, g.style.top, g.style.width, g.style.height],
            [`${556 * z}px`, `${view[1] - 92 * z}px`, `${68 * z}px`, `${92 * z}px`], `gutter cover: ${why}`);
        const more = document.getElementById('inventory-more');
        assert.equal(more.style.left, `${624 * z}px`, `cue: ${why}`);
        assert.equal(more.style.top, `${Math.round(view[1] - 108 * z)}px`, `cue: ${why}`);
    };
    apply();
    check(1.5, 'at 2560x1440');
    hudStep = -1;
    apply();
    check(1, 'HUD size one step down');
    hudStep = 0;
    view = [1920, 1080];
    apply();
    check(1, 'a smaller window');
    view = [2560, 1440];
    apply();
    check(1.5, 'and back across the step');
    delete window.updateTrayOverflow;
    delete window.game;
    game.remove();
    root.removeProperty('--hud-zoom');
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
