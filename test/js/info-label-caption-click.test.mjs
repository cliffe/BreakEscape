// The HUD caption acts on its item (click), and the most recent input decides which caption shows.
// jsdom; info-label.js is copied into a temp directory as info-label-tap-target.test.mjs does.
// Plan: tmp/handover/ms2/inventory-captions/PLAN.md (3a, 3b, section 5, T1-T14).
// Run with: node test/js/info-label-caption-click.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const css = readFileSync(join(here, '../../public/break_escape/css/hud.css'), 'utf8');
const themes = readFileSync(join(here, '../../public/break_escape/css/ui-themes.css'), 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'info-label-caption-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(dir, 'constants.js'), 'export const INTERACTION_RANGE = 64; export const INTERACTION_RANGE_SQ = 64 * 64;');
writeFileSync(join(dir, 'conditional-text.js'),
    'export function resolveObjectField(data, field, fallback) { const v = data && data[field]; return typeof v === "function" ? v() : (v || fallback); }');
writeFileSync(join(dir, 'display-dashes.js'), 'export const displayDashes = t => t;');
writeFileSync(join(dir, 'computer-keywords.js'), readFileSync(join(js, 'utils/computer-keywords.js'), 'utf8'));
writeFileSync(join(dir, 'pc-observations.js'), readFileSync(join(js, 'utils/pc-observations.js'), 'utf8'));
writeFileSync(join(dir, 'walls.js'), 'export const interactionLineClear = () => true;');
writeFileSync(join(dir, 'reach-real.js'), readFileSync(join(js, 'systems/interaction-reach.js'), 'utf8'));
writeFileSync(join(dir, 'reach.js'), "export * from './reach-real.js'; export const reachX = o => o.x; export const reachY = o => o.y; export const reachYSeated = o => o.y; export const aimX = o => o.x; export const aimY = o => o.y; export const aimDiff = () => ({ diff: 0 });");
writeFileSync(join(dir, 'npc-reach.js'), 'export function npcReachDistSq(p, s, d){return s.__reachSq ?? d;}');
writeFileSync(join(dir, 'info-label.js'), readFileSync(join(js, 'ui/info-label.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants.js'")
    .replace("'../utils/conditional-text.js'", "'./conditional-text.js'")
    .replace("'../utils/display-dashes.js'", "'./display-dashes.js'")
    .replace("'../utils/pc-observations.js'", "'./pc-observations.js'")
    .replace("'../systems/interaction-walls.js'", "'./walls.js'")
    .replace("'../systems/interaction-reach.js'", "'./reach.js'")
    .replace("'../systems/npc-reach.js'", "'./npc-reach.js'"));

// ---- the page, a fake clock and fake timers ----
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const W = dom.window;
globalThis.window = W;
globalThis.document = W.document;
globalThis.MouseEvent = W.MouseEvent;
let clock = 1000;
globalThis.performance = { now: () => clock };
Date.now = () => 1_700_000_000_000 + clock;
let timers = [];
let timerSeq = 0;
globalThis.setTimeout = (fn, ms) => { const id = ++timerSeq; timers.push({ id, fn, at: clock + ms }); return id; };
globalThis.clearTimeout = (id) => { timers = timers.filter(t => t.id !== id); };
function advance(ms) {
    const end = clock + ms;
    for (;;) {
        const due = timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        timers = timers.filter(t => t !== due);
        clock = Math.max(clock, due.at);
        due.fn();
    }
    clock = end;
}
let hoverMedia = false; // true: (hover: none) matches
W.matchMedia = (q) => ({ matches: hoverMedia && /hover:\s*none/.test(q) });

const mod = await import(pathToFileURL(join(dir, 'info-label.js')));
const { createInfoLabel, updateInfoLabel, setHudLabel, clearHudLabel, noteInteractionSource, _resetForTests, HOVER_GRACE_MS, TOUCH_LABEL_MS } = mod;

const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const tray = document.createElement('div');
document.body.appendChild(tray);
W.game = { sys: { game: { canvas } } }; // scene-shaped: no .canvas on it (plan 3a)
createInfoLabel();
const labelEl = document.getElementById('hud-info-label');
labelEl.getBoundingClientRect = () => ({ left: 400, top: 600, right: 600, bottom: 640, width: 200, height: 40 });

let canvasDowns = 0, docClicks = 0;
canvas.addEventListener('pointerdown', () => { canvasDowns++; });
document.addEventListener('click', () => { docClicks++; });
let touchMedia = () => {};

function pe(type, target, o = {}) {
    const e = new W.Event(type, { bubbles: true, cancelable: true });
    e.pointerType = o.pointerType || 'mouse';
    e.clientX = o.x ?? 0; e.clientY = o.y ?? 0;
    target.dispatchEvent(e);
    return e;
}
const enter = (el, o = {}) => { const e = new W.Event('mouseenter', { bubbles: false }); e.clientX = o.x ?? 0; e.clientY = o.y ?? 0; el.dispatchEvent(e); };
const leave = (el, o = {}) => { const e = new W.Event('mouseleave', { bubbles: false }); e.clientX = o.x ?? 0; e.clientY = o.y ?? 0; el.dispatchEvent(e); };
const move = (x, y, pointerType = 'mouse') => pe('pointermove', document.body, { x, y, pointerType });
const click = (el) => { const e = new W.MouseEvent('click', { bubbles: true, cancelable: true }); el.dispatchEvent(e); return e; };
const key = (el, k = 'ArrowRight') => el.dispatchEvent(new W.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

let state;
function mkSlot(name) {
    const slot = document.createElement('div');
    const img = document.createElement('img');
    img.scenarioData = { name };
    slot.appendChild(img);
    tray.appendChild(slot);
    // the img listener copies inventory.js:1419-1429 with a stub guard
    img.addEventListener('click', (e) => {
        state.img++; state.lastEvent = e;
        if (state.forced) return;
        state.menu++;
    });
    // forwardSlotPointer
    slot.addEventListener('click', (e) => {
        state.slot++;
        if (e.target === img || img.contains(e.target)) return;
        img.dispatchEvent(new W.MouseEvent('click', { clientX: e.clientX, clientY: e.clientY, bubbles: false }));
    });
    // bindSlotHover: the target is read at hover time
    slot.addEventListener('mouseenter', () => { const im = slot.querySelector('img'); setHudLabel(name, im ? { target: im } : undefined); });
    slot.addEventListener('mouseleave', () => clearHudLabel());
    W.inventory = { items: [img] };
    return { slot, img };
}

const fridge = { x: 300, y: 300, active: true, interactable: true, visible: true, scenarioData: { name: 'Bar fridge', observations: "Kwame's under-counter fridge." } };
const tablet = { x: 330, y: 300, active: true, interactable: true, visible: true, scenarioData: { name: 'Tablet', observations: "Wrona's tablet." } };
W.rooms = { bar: { objects: { fridge, tablet } } };
const tick = () => { W.player = { x: 296, y: 300, direction: 'up' }; clock += 150; updateInfoLabel(); };
const shown = () => (labelEl.classList.contains('visible') ? labelEl.textContent : null);
const has = (c) => labelEl.classList.contains(c);

beforeEach(() => {
    timers = [];
    hoverMedia = false;
    _resetForTests();
    W.player = null; clock += 150; updateInfoLabel(); // no player: the world line is blank
    clearHudLabel();
    tray.textContent = '';
    state = { img: 0, slot: 0, menu: 0, forced: false, lastEvent: null };
    canvasDowns = 0; docClicks = 0;
    W.MinigameFramework = { currentMinigame: null };
    for (const h of ['__pendingTapUse', '__pendingNpcTalk', '__pendingDoorUse', '__pendingGateWalk', '__pendingOverlapWalk', '__pendingHandoverWalk']) delete W[h];
    clock += 1000;
});

test('HOVER_GRACE_MS is 500 and exported', () => {
    assert.equal(HOVER_GRACE_MS, 500);
});

test('T1 mouse: hovering a slot shows its name and makes the label actionable; a proximity caption does not', () => {
    const { slot } = mkSlot('Hi-vis vest');
    enter(slot);
    assert.equal(shown(), 'Hi-vis vest');
    assert.ok(has('hud-info-actionable'));
    leave(slot); advance(HOVER_GRACE_MS + 10);
    tick();
    assert.match(shown(), /fridge/i);
    assert.ok(!has('hud-info-actionable'));
});

test('T2 mouse: leave the slot, enter the label inside the grace, click: the item runs exactly once, no double fire', () => {
    const { slot, img } = mkSlot('Hi-vis vest');
    enter(slot);
    leave(slot);
    advance(HOVER_GRACE_MS - 100);
    assert.equal(shown(), 'Hi-vis vest');
    enter(labelEl);
    advance(HOVER_GRACE_MS * 2);
    assert.equal(shown(), 'Hi-vis vest', 'entering the label cancels the grace');
    const e = click(labelEl);
    assert.equal(state.img, 1);
    assert.equal(state.menu, 1);
    assert.equal(state.slot, 0);
    assert.equal(docClicks, 0);
    assert.equal(canvasDowns, 0);
    assert.equal(state.lastEvent.bubbles, false);
    assert.equal(state.lastEvent.clientX, 0);
    assert.equal(state.lastEvent.clientY, 0);
    assert.equal(state.lastEvent.target, img);
    assert.ok(e.defaultPrevented);
});

test('T2b mouse: leaving the label clears the caption', () => {
    const { slot } = mkSlot('Hi-vis vest');
    enter(slot); leave(slot); enter(labelEl);
    leave(labelEl);
    assert.equal(shown(), null);
    assert.ok(!has('hud-info-actionable'));
});

test('T2c mouse: a pointer heading for the caption keeps the grace', () => {
    const { slot } = mkSlot('Hi-vis vest');
    enter(slot); leave(slot, { x: 500, y: 700 });
    move(500, 700); move(500, 680); move(500, 660);
    enter(labelEl);
    click(labelEl);
    assert.equal(state.img, 1);
});

test('T3 mouse: with no label entry and no pointermove the caption clears and loses the class after the grace', () => {
    const { slot } = mkSlot('Hi-vis vest');
    enter(slot); leave(slot);
    advance(HOVER_GRACE_MS - 1);
    assert.equal(shown(), 'Hi-vis vest');
    advance(2);
    assert.equal(shown(), null);
    assert.ok(!has('hud-info-actionable'));
});

test('T3b mouse: a pointermove more than 8 px away from the label ends the grace', () => {
    const { slot } = mkSlot('Hi-vis vest');
    enter(slot); leave(slot, { x: 500, y: 645 });
    move(500, 650); move(500, 720);
    assert.ok(!has('hud-info-actionable'), 'click-through again');
    assert.equal(shown(), null);
    enter(labelEl);
    assert.ok(!has('hud-info-actionable'));
    click(labelEl);
    assert.equal(state.img, 0);
});

test('T4 a click after the target is detached, or removed from inventory.items, runs nothing and clears the caption', () => {
    let m = mkSlot('Hi-vis vest');
    enter(m.slot); leave(m.slot); enter(labelEl);
    m.img.remove();
    click(labelEl);
    assert.equal(state.img, 0);
    assert.equal(shown(), null);
    tray.textContent = '';
    m = mkSlot('Guard jacket');
    enter(m.slot); leave(m.slot); enter(labelEl);
    W.inventory.items = [];
    click(labelEl);
    assert.equal(state.img, 0);
    assert.equal(shown(), null);
});

test('T5 the caption click goes through the img listener, so its guard applies', () => {
    const { slot } = mkSlot('Hi-vis vest');
    state.forced = true;
    enter(slot); leave(slot); enter(labelEl);
    click(labelEl);
    assert.equal(state.img, 1);
    assert.equal(state.menu, 0);
});

test('T6 touch: a tray tap shows a touch caption that a tap on it only ends', () => {
    hoverMedia = true;
    const { slot, img } = mkSlot('Hi-vis vest');
    pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
    assert.equal(shown(), 'Hi-vis vest');
    assert.ok(has('hud-info-touch'));
    assert.ok(!has('hud-info-actionable'));
    pe('pointerdown', labelEl, { pointerType: 'touch' });
    assert.equal(shown(), null);
    assert.equal(state.img, 0);
    pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
    pe('pointerdown', document.body, { pointerType: 'touch' });
    assert.equal(shown(), null);
});

test('T6b hybrid: a touch pointer then mouseenter gives the touch caption with a timer; a mouse move then enter gives the actionable one', () => {
    const { slot, img } = mkSlot('Hi-vis vest');
    pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
    assert.ok(has('hud-info-touch'));
    assert.ok(!has('hud-info-actionable'));
    advance(TOUCH_LABEL_MS + 10);
    assert.equal(shown(), null);
    pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
    assert.equal(shown(), 'Hi-vis vest');
    pe('pointerdown', document.body, { pointerType: 'touch' });
    assert.equal(shown(), null);
    move(10, 10, 'mouse'); enter(slot);
    assert.ok(has('hud-info-actionable'));
    assert.ok(!has('hud-info-touch'));
});

test('T6c touch swallow: a tap on the visible touch caption walks nowhere and opens nothing', () => {
    hoverMedia = true;
    const { slot, img } = mkSlot('Hi-vis vest');
    pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
    const down = pe('pointerdown', labelEl, { pointerType: 'touch' });
    const ts = new W.Event('touchstart', { bubbles: true, cancelable: true });
    labelEl.dispatchEvent(ts);
    const c = click(labelEl);
    assert.equal(canvasDowns, 0);
    assert.equal(W.__pendingTapUse, undefined);
    assert.equal(state.img, 0);
    assert.equal(state.menu, 0);
    assert.ok(c.defaultPrevented);
    assert.equal(docClicks, 0);
    assert.ok(down.defaultPrevented, 'touchTapOff cancels the compat events');
    assert.ok(ts.defaultPrevented, 'the touchstart that follows is prevented too');
});

test('T6d(i) hybrid flip to mouse, slot left after the flip: the caption turns actionable and runs once', () => {
    const { slot, img } = mkSlot('Hi-vis vest');
    pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
    assert.ok(has('hud-info-touch'));
    move(10, 10, 'mouse');
    assert.ok(!has('hud-info-touch'));
    assert.ok(has('hud-info-actionable'));
    leave(slot); enter(labelEl);
    click(labelEl);
    assert.equal(state.img, 1);
});

test('T6d(i) hybrid flip to mouse, slot left before the flip: a fresh enter brings the actionable caption back', () => {
    const { slot, img } = mkSlot('Hi-vis vest');
    pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
    leave(slot);
    move(10, 10, 'mouse');
    assert.ok(!has('hud-info-touch'));
    enter(slot);
    assert.ok(has('hud-info-actionable'));
    leave(slot); enter(labelEl);
    click(labelEl);
    assert.equal(state.img, 1);
});

test('T6d(ii) a mouse hover caption, then a touch pointerdown: not actionable, a click on it does nothing', () => {
    const { slot } = mkSlot('Hi-vis vest');
    enter(slot);
    assert.ok(has('hud-info-actionable'));
    pe('pointerdown', document.body, { pointerType: 'touch' });
    assert.ok(!has('hud-info-actionable'));
    click(labelEl);
    assert.equal(state.img, 0);
});

test('T6e the touch class lives with showTouchLabel only', () => {
    hoverMedia = true;
    const { slot, img } = mkSlot('Hi-vis vest');
    pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
    assert.ok(has('hud-info-touch'));
    advance(TOUCH_LABEL_MS + 10);
    assert.ok(!has('hud-info-touch'));
    assert.ok(!has('visible'));
    pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
    assert.ok(has('hud-info-touch'));
    pe('pointerdown', document.body, { pointerType: 'touch' });
    assert.ok(!has('hud-info-touch'));
    assert.ok(!has('hud-info-actionable'));
});

test('T6f the classes stay off for the proximity caption, a no-target hover and mouse hover (no touch class)', () => {
    tick();
    assert.match(shown(), /fridge/i);
    assert.ok(!has('hud-info-touch') && !has('hud-info-actionable'));
    setHudLabel('Menu');
    assert.equal(shown(), 'Menu');
    assert.ok(!has('hud-info-touch') && !has('hud-info-actionable'));
    clearHudLabel();
    const { slot } = mkSlot('Hi-vis vest');
    enter(slot);
    assert.ok(!has('hud-info-touch'));
});

test('T6g a fresh page, with no pointer event, makes a slot hover actionable; so does a reset', () => {
    const { slot } = mkSlot('Hi-vis vest');
    enter(slot);
    assert.ok(has('hud-info-actionable'));
    leave(slot); advance(HOVER_GRACE_MS + 10);
    _resetForTests();
    enter(slot);
    assert.ok(has('hud-info-actionable'));
});

test('T6h a touchstart on the visible touch label is default-prevented', () => {
    hoverMedia = true;
    const { slot, img } = mkSlot('Hi-vis vest');
    pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
    const down = pe('pointerdown', labelEl, { pointerType: 'touch' });
    const ts = new W.Event('touchstart', { bubbles: true, cancelable: true });
    labelEl.dispatchEvent(ts);
    assert.ok(down.defaultPrevented);
    assert.ok(ts.defaultPrevented);
});

test('T7 a hover with no target (a HUD button) is never actionable', () => {
    setHudLabel('Menu');
    assert.equal(shown(), 'Menu');
    assert.ok(!has('hud-info-actionable'));
    clearHudLabel();
    assert.equal(shown(), null);
});

test('T8 hud.css and ui-themes.css style the two classes; the base rule stays click-through', () => {
    const rule = (sel, src = css) => { const i = src.indexOf(`${sel} {`); assert.ok(i >= 0, `${sel} rule exists`); return src.slice(i, src.indexOf('}', i)); };
    assert.match(rule('#hud-info-label.hud-info-actionable'), /pointer-events:\s*auto/);
    assert.match(rule('#hud-info-label.visible.hud-info-touch'), /pointer-events:\s*auto/);
    assert.match(rule('#hud-info-label'), /pointer-events:\s*none/);
    assert.match(themes, /#hud-info-label\.hud-info-actionable:hover[^{]*\{[^}]*var\(--ui-accent\)/);
    assert.match(css, /#hud-info-label\.hud-info-actionable:hover/);
});

test('T9 a hover, then a pending tap armed later, shows the tap target', () => {
    setHudLabel('Inventory');
    tick();
    assert.equal(shown(), 'Inventory');
    clock += 10;
    W.__pendingTapUse = () => ({ obj: tablet, at: Date.now() });
    tick();
    assert.match(shown(), /tablet/i);
});

test('T10 a pending tap, then a newer hover, shows the hover; leaving past the grace shows the tap again', () => {
    const { slot } = mkSlot('Hi-vis vest');
    const armed = Date.now() - 20;
    W.__pendingTapUse = () => ({ obj: tablet, at: armed });
    tick();
    assert.match(shown(), /tablet/i);
    clock += 10;
    enter(slot);
    tick();
    assert.equal(shown(), 'Hi-vis vest');
    leave(slot);
    advance(HOVER_GRACE_MS + 10);
    tick();
    assert.match(shown(), /tablet/i);
});

test('T10b a walk armed, a hover 50 ms later and before the tick: the hover still wins', () => {
    const { slot } = mkSlot('Hi-vis vest');
    const armedAt = Date.now();
    W.__pendingTapUse = () => ({ obj: tablet, at: armedAt });
    clock += 50;
    enter(slot);
    tick();
    assert.equal(shown(), 'Hi-vis vest');
});

test('T11 a hover, then a key on the body, shows the nearest pick; a key in an input leaves the hover', () => {
    setHudLabel('Inventory');
    clock += 10;
    const input = document.createElement('input');
    document.body.appendChild(input);
    key(input);
    tick();
    assert.equal(shown(), 'Inventory');
    clock += 10;
    key(document.body);
    tick();
    assert.match(shown(), /fridge/i);
    key(document.body, 'Shift');
    input.remove();
});

test('T12 a hover, then a pointerdown on the canvas, shows the world line; a pointerdown on a HUD div does not', () => {
    setHudLabel('Inventory');
    clock += 10;
    const hud = document.createElement('div');
    document.body.appendChild(hud);
    pe('pointerdown', hud);
    tick();
    assert.equal(shown(), 'Inventory');
    clock += 10;
    pe('pointerdown', canvas);
    tick();
    assert.match(shown(), /fridge/i);
    hud.remove();
});

test('T13 a refresh after a key press keeps the world line; a fresh hover brings the caption back', () => {
    setHudLabel('Inventory');
    clock += 10;
    key(document.body);
    tick();
    assert.match(shown(), /fridge/i);
    setHudLabel('Inventory', { refresh: true });
    assert.match(shown(), /fridge/i);
    clock += 10;
    setHudLabel('Inventory');
    assert.equal(shown(), 'Inventory');
});

test('T14 touch: a world tap then a tray tap shows the label; a tray tap then a world tap shows the world line', () => {
    hoverMedia = true;
    const { slot, img } = mkSlot('Hi-vis vest');
    tick();
    pe('pointerdown', canvas, { pointerType: 'touch' });
    clock += 100;
    pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
    tick();
    assert.equal(shown(), 'Hi-vis vest');
    clock += 100;
    pe('pointerdown', canvas, { pointerType: 'touch' });
    tick();
    assert.match(shown(), /fridge/i);
});

test('T17 inventory.js and game.js carry the plan\'s hooks', () => {
    const inv = readFileSync(join(js, 'systems/inventory.js'), 'utf8');
    const bind = inv.slice(inv.indexOf('export function bindSlotHover'), inv.indexOf('// Helper function to create a unique identifier'));
    assert.match(bind, /querySelector\('img'\)/);
    assert.match(bind, /target/);
    assert.match(inv, /setHudLabel\(inventoryHoverLabel\(hovered\.scenarioData\),\s*\{\s*target:\s*hovered,\s*refresh:\s*true\s*\}\)/);
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /window\.__pendingHandoverWalk\s*=\s*\(\)\s*=>\s*pendingHandoverWalk\.get\(\)/);
});

test('T18 a world input newer than a touch caption ends the touch state (key, canvas pointerdown, pending walk)', () => {
    hoverMedia = true;
    const { slot, img } = mkSlot('Hi-vis vest');
    const touchThen = (world) => {
        tick();
        clock += 10;
        pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
        assert.ok(has('hud-info-touch'));
        clock += 10;
        world();
        assert.ok(!has('hud-info-touch'), 'the touch class goes with the touch caption');
        assert.match(shown(), /fridge/i);
        const down = pe('pointerdown', labelEl, { pointerType: 'touch' });
        assert.ok(!down.defaultPrevented, 'no touchTapOff is left to swallow a tap');
    };
    touchThen(() => key(document.body));
    touchThen(() => pe('pointerdown', canvas, { pointerType: 'touch' }));
    touchThen(() => { const at = Date.now(); W.__pendingTapUse = () => ({ at, obj: fridge }); tick(); });
});

test('T19 a hovered slot removed without a mouseleave is not actionable and a click runs nothing', () => {
    const { slot } = mkSlot('Hi-vis vest');
    enter(slot);
    assert.ok(has('hud-info-actionable'));
    slot.remove();
    advance(5000);
    tick();
    assert.ok(!has('hud-info-actionable'));
    click(labelEl);
    assert.equal(state.img, 0);
});

test('T20 a key press during the grace ends the lingering hover at once', () => {
    const { slot } = mkSlot('Hi-vis vest');
    tick();
    clock += 10;
    enter(slot); leave(slot);
    assert.ok(has('hud-info-actionable'));
    clock += 10;
    key(document.body);
    assert.ok(!has('hud-info-actionable'));
    assert.match(shown(), /fridge/i);
    click(labelEl);
    assert.equal(state.img, 0);
    assert.equal(timers.length, 0, 'no grace timer remains');
});

test('T20b a canvas pointerdown during the grace ends the lingering hover at once', () => {
    const { slot } = mkSlot('Hi-vis vest');
    tick();
    clock += 10;
    enter(slot); leave(slot);
    clock += 10;
    pe('pointerdown', canvas);
    assert.ok(!has('hud-info-actionable'));
    assert.match(shown(), /fridge/i);
    click(labelEl);
    assert.equal(state.img, 0);
    assert.equal(timers.length, 0, 'no grace timer remains');
});

// ---- the X on the full-width caption (a sideways phone; hud-lanes.js sets hud-caption-wide) ----
const touchStart = () => { const e = new W.Event('touchstart', { bubbles: true, cancelable: true }); labelEl.dispatchEvent(e); return e; };
const stand = (x) => { W.player = { x, y: 300, direction: 'up' }; clock += 150; updateInfoLabel(); };
function wide(t) { labelEl.classList.add('hud-caption-wide'); t.after(() => labelEl.classList.remove('hud-caption-wide')); }

test('T21 touch: the X puts the wide caption away until the player moves about a tile', (t) => {
    hoverMedia = true;
    tick();
    assert.ok(has('hud-info-closable'));
    wide(t);
    pe('pointerdown', labelEl, { pointerType: 'touch' });
    const ts = touchStart();
    assert.ok(ts.defaultPrevented, 'no click follows the tap');
    assert.equal(shown(), null);
    assert.ok(!has('hud-info-closable'));
    assert.equal(canvasDowns, 0, 'the tap never reaches the room');
    tick(); tick();
    assert.equal(shown(), null, 'still off while standing there');
    stand(296 - 40);
    assert.match(shown(), /fridge/i);
});

test('T21b mouse: a click on the X does the same; a caption that is not full width is not closed', (t) => {
    tick();
    pe('pointerdown', labelEl); click(labelEl);
    assert.match(shown(), /fridge/i, 'the column caption has no X');
    wide(t);
    pe('pointerdown', labelEl); click(labelEl);
    assert.equal(shown(), null);
    tick();
    assert.equal(shown(), null);
});

test('T21c the X belongs to the world line only: not a hover caption, not the tap that ends a touch caption', (t) => {
    hoverMedia = true;
    const { slot, img } = mkSlot('Hi-vis vest');
    tick();
    wide(t);
    clock += 10;
    pe('pointerdown', img, { pointerType: 'touch' }); enter(slot);
    assert.equal(shown(), 'Hi-vis vest');
    assert.ok(!has('hud-info-closable'));
    pe('pointerdown', labelEl, { pointerType: 'touch' }); touchStart();
    assert.match(shown(), /fridge/i, 'the first tap ends the touch caption and leaves the world line');
});

test('T21d hud.css: only the X takes taps, 44px by 44px whatever the frame, on a compact screen', () => {
    const at = css.indexOf('body.hud-compact #hud-info-label.hud-caption-wide.hud-info-closable.visible::after {');
    assert.ok(at > 0);
    const rule = css.slice(at, css.indexOf('}', at));
    assert.match(rule, /pointer-events:\s*auto/);
    assert.match(rule, /width:\s*calc\(44px \/ var\(--hud-zoom, 1\)\)/);
    assert.match(rule, /\n\s*height:\s*calc\(44px \/ var\(--hud-zoom, 1\)\)/, 'its own height, not the box inside the frame');
    assert.ok(!/\bbottom:/.test(rule));
    const box = css.slice(css.lastIndexOf('body.hud-compact #hud-info-label.hud-caption-wide.hud-info-closable.visible {', at), at);
    assert.ok(!/pointer-events/.test(box));
});

test('T21e after the X, new words on the same thing bring the caption back', (t) => {
    const was = fridge.scenarioData.observations;
    t.after(() => { fridge.scenarioData.observations = was; });
    tick(); wide(t);
    pe('pointerdown', labelEl); click(labelEl);
    tick();
    assert.equal(shown(), null);
    fridge.scenarioData.observations = 'The fridge door hangs open.';
    tick();
    assert.match(shown(), /hangs open/);
});

test('T21f no X on "Opening..." nor in the fight view', (t) => {
    t.after(() => W.document.body.classList.remove('hud-fight'));
    tick();
    assert.ok(has('hud-info-closable'));
    const token = mod.showOpeningCaption(fridge);
    advance(1000);
    assert.match(shown(), /Opening/);
    assert.ok(!has('hud-info-closable'));
    mod.clearOpeningCaption(token);
    tick();
    assert.ok(has('hud-info-closable'));
    W.document.body.classList.add('hud-fight');
    tick();
    assert.ok(!has('hud-info-closable'));
});

test('T21g a press on the X let go elsewhere does nothing, nor does the next tap in the room', (t) => {
    tick(); wide(t);
    pe('pointerdown', labelEl);
    pe('pointerdown', canvas); click(canvas);
    click(labelEl);
    assert.match(shown(), /fridge/i);
});

// ---- a pass-through caption (the Mythos button's): it never catches a press ----
writeFileSync(join(dir, 'mythos-cast-fx.js'), readFileSync(join(js, 'systems/mythos-cast-fx.js'), 'utf8')
    .replace("'../utils/pixel-text.js'", "'./pixel-text.js'"));
writeFileSync(join(dir, 'pixel-text.js'), 'export function pixelText() { return {}; }\nexport function pixelTextBox() { return { width: 40, height: 10 }; }\n');
writeFileSync(join(dir, 'mythos-cast.js'), readFileSync(join(js, 'systems/mythos-cast.js'), 'utf8'));
const { installMythosCast } = await import(pathToFileURL(join(dir, 'mythos-cast.js')));

// A finger press where the caption lies: the browser gives it to the caption only while it takes
// pointer events (hud.css: .visible.hud-info-touch), else to the canvas under it.
function pressAtCaption() {
    const takes = labelEl.classList.contains('visible') && labelEl.classList.contains('hud-info-touch');
    const e = new W.MouseEvent('pointerdown', { bubbles: true, cancelable: true });
    Object.defineProperty(e, 'pointerType', { value: 'touch' });
    (takes ? labelEl : canvas).dispatchEvent(e);
    return e;
}
function touchCaption(text, opts) {
    _resetForTests();
    hoverMedia = true;
    setHudLabel(text, opts);
    assert.ok(labelEl.classList.contains('visible'));
}

test('a pass-through caption takes no pointer events, and a press is not prevented and clears it', () => {
    touchCaption('Mythos, 5200 tokens left', { passThrough: true });
    assert.ok(!labelEl.classList.contains('hud-info-touch'));
    const before = canvasDowns;
    const e = pressAtCaption();
    assert.equal(e.defaultPrevented, false);
    assert.equal(canvasDowns, before + 1);
    assert.ok(!labelEl.classList.contains('visible'));
    // even a press reported on the caption is left alone
    touchCaption('Mythos, 5200 tokens left', { passThrough: true });
    const own = new W.MouseEvent('pointerdown', { bubbles: true, cancelable: true });
    labelEl.dispatchEvent(own);
    assert.equal(own.defaultPrevented, false);
    hoverMedia = false;
});

test('an ordinary caption still swallows its tap, also when it replaced a pass-through one', () => {
    for (const first of [null, 'Mythos, 5200 tokens left']) {
        _resetForTests();
        hoverMedia = true;
        if (first) setHudLabel(first, { passThrough: true });
        setHudLabel('Menu (Esc)');
        assert.ok(labelEl.classList.contains('hud-info-touch'));
        const before = canvasDowns;
        assert.equal(pressAtCaption().defaultPrevented, true);
        assert.equal(canvasDowns, before);
    }
    // and a pass-through one replacing an ordinary one lets go
    setHudLabel('Menu (Esc)');
    setHudLabel('Mythos, 5200 tokens left', { passThrough: true });
    assert.ok(!labelEl.classList.contains('hud-info-touch'));
    hoverMedia = false;
});

test('armed, one press on a PC under the Mythos caption casts', async () => {
    const reached = [];
    const pc = { x: 10, y: 10, active: true, visible: true, alpha: 1, interactable: true, scenarioData: { id: 'pc1', lockType: 'login' } };
    W.player = { x: 10, y: 40 };
    const cast = installMythosCast({
        api: { mythosConfig: () => ({ name: 'Mythos', cry: '!', tokens: 5200 }), mythosReach: async (id) => { reached.push(id); return { ok: false, reason: 'no_route' }; } },
        w: W, doc: document, fx: { showCry: () => () => {}, playSignal: async () => false, later: () => {} }
    });
    const onDown = () => cast.handleTap({ objects: [pc], walk: () => true, inReach: () => true });
    canvas.addEventListener('pointerdown', onDown);
    cast.arm();
    touchCaption('Mythos, 5200 tokens left', { passThrough: true });
    pressAtCaption();
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(reached, ['pc1']);
    assert.ok(!labelEl.classList.contains('visible'));
    canvas.removeEventListener('pointerdown', onDown);
    cast.destroy();
    delete W.player;
    hoverMedia = false;
});
