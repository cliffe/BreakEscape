// m04 R4 follow-ups to #445 (BE0):
// (1) Esc on an open objectives panel with keyboard focus inside it folds the panel first;
//     with focus elsewhere a desktop Esc still reaches the game menu (the panel is a side panel).
// (2) N2: a mouse press on a HUD control does not focus it, so the next Space jumps instead of
//     pressing the control again (the casebook button's mousedown preventDefault, HUD-wide).
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dom = new JSDOM('<!doctype html><html><body><button id="outside">outside</button></body></html>', { pretendToBeVisual: true });
const eng = mkdtempSync(join(tmpdir(), 'hud-click-focus-'));
writeFileSync(join(eng, 'package.json'), '{"type":"module"}\n');
for (const f of ['ui/modal-stack.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/overlay-open.js', 'ui/objectives-panel.js', 'ui/hud-lanes.js', 'ui/hud-pointer-focus.js']) {
    mkdirSync(dirname(join(eng, f)), { recursive: true });
    writeFileSync(join(eng, f), readFileSync(join(js, f), 'utf8'));
}
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(dom.window, 'innerWidth', { value: 1280, configurable: true });
Object.defineProperty(dom.window, 'innerHeight', { value: 800, configurable: true });
const { ObjectivesPanel } = await import(pathToFileURL(join(eng, 'ui/objectives-panel.js')));
const { pressKeepsFocus, startHudPointerFocus } = await import(pathToFileURL(join(eng, 'ui/hud-pointer-focus.js')));

const aims = [{ aimId: 'a', title: 'Find', status: 'active', tasks: [] }];
const makePanel = () => new ObjectivesPanel({ addListener() {}, removeListener() {}, getActiveAims: () => aims });

function esc() {
    const ev = new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    let reachedBubble = false;
    dom.window.addEventListener('keydown', () => { reachedBubble = true; }, { once: true });
    (document.activeElement || document.body).dispatchEvent(ev);
    return { prevented: ev.defaultPrevented, reachedBubble };
}

function press(el, button = 0) {
    const ev = new dom.window.MouseEvent('mousedown', { bubbles: true, cancelable: true, button });
    el.dispatchEvent(ev);
    return ev.defaultPrevented;
}

// ---- (1) Escape ----
test('desktop, panel open, focus on the page: Esc passes on to the game menu and the panel stays open', () => {
    const panel = makePanel();
    panel.setCollapsed(false);
    document.activeElement?.blur?.();
    const r = esc();
    assert.equal(r.prevented, false);
    assert.equal(r.reachedBubble, true, 'the window-level (game menu) listener sees it');
    assert.equal(panel.isCollapsed, false);
    panel.destroy();
});

test('desktop, panel open, its toggle focused (tabbed to): Esc folds the panel and stops there', () => {
    const panel = makePanel();
    panel.setCollapsed(false);
    const toggle = panel.container.querySelector('.objectives-toggle');
    toggle.focus();
    assert.equal(document.activeElement, toggle);
    const r = esc();
    assert.equal(panel.isCollapsed, true, 'folded');
    assert.equal(r.prevented, true);
    assert.equal(r.reachedBubble, false, 'the game menu does not also open');
    // Folded now: the next Esc goes on to the menu
    const r2 = esc();
    assert.equal(r2.reachedBubble, true);
    assert.equal(r2.prevented, false);
    toggle.blur();
    panel.destroy();
});

test('phone sheet: Esc still folds it with focus on the page (unchanged)', () => {
    Object.defineProperty(dom.window, 'innerWidth', { value: 390, configurable: true });
    Object.defineProperty(dom.window, 'innerHeight', { value: 844, configurable: true });
    const panel = makePanel();
    panel.toggleCollapse();
    assert.ok(panel.container.classList.contains('objectives-sheet'));
    document.activeElement?.blur?.();
    const r = esc();
    assert.equal(panel.isCollapsed, true);
    assert.equal(r.reachedBubble, false);
    panel.destroy();
    Object.defineProperty(dom.window, 'innerWidth', { value: 1280, configurable: true });
    Object.defineProperty(dom.window, 'innerHeight', { value: 800, configurable: true });
});

test('escFolds: collapsed never folds; focus outside the panel does not count', () => {
    const c = document.createElement('div');
    const inner = document.createElement('button');
    c.appendChild(inner);
    document.body.appendChild(c);
    assert.equal(ObjectivesPanel.escFolds(c, true, inner), false);
    assert.equal(ObjectivesPanel.escFolds(c, false, inner), true);
    assert.equal(ObjectivesPanel.escFolds(c, false, document.getElementById('outside')), false);
    assert.equal(ObjectivesPanel.escFolds(c, false, document.body), false);
    assert.equal(ObjectivesPanel.escFolds(null, false, inner), false);
    c.remove();
});

// ---- (2) pointer presses on HUD controls ----
startHudPointerFocus(document);

test('a left press on the objectives toggle does not take focus; the click still toggles', () => {
    const panel = makePanel();
    panel.setCollapsed(false);
    const toggle = panel.container.querySelector('.objectives-toggle');
    assert.equal(press(toggle), true, 'mousedown default (focus) is cancelled');
    toggle.click();
    assert.equal(panel.isCollapsed, true, 'the click still works');
    panel.destroy();
});

test('other HUD roots are covered; a press on its child icon counts too', () => {
    const roots = ['doom-bar', 'hud-menu-button', 'bag-panel', 'bag-toast'];
    for (const id of roots) {
        const el = document.createElement(id === 'hud-menu-button' ? 'div' : 'button');
        el.id = id;
        if (el.tagName === 'DIV') el.tabIndex = 0;
        const icon = document.createElement('span');
        el.appendChild(icon);
        document.body.appendChild(el);
        assert.equal(press(icon), true, `${id} keeps focus where it was`);
        el.remove();
    }
});

test('not affected: a button outside the HUD, a right press, a typing field in a HUD root, a non-focusable HUD spot', () => {
    assert.equal(press(document.getElementById('outside')), false);
    const panel = makePanel();
    const toggle = panel.container.querySelector('.objectives-toggle');
    assert.equal(press(toggle, 2), false, 'right button');
    const field = document.createElement('input');
    panel.container.appendChild(field);
    assert.equal(press(field), false, 'a text field still takes focus');
    const plain = document.createElement('span');
    panel.container.appendChild(plain);
    assert.equal(press(plain), false, 'plain text: nothing to focus, nothing cancelled');
    panel.destroy();
});

test('pressKeepsFocus is safe on odd input', () => {
    assert.equal(pressKeepsFocus(null), false);
    assert.equal(pressKeepsFocus({ button: 0, target: null }), false);
    assert.equal(pressKeepsFocus({ button: 0, target: {} }), false);
});

test('startHudPointerFocus installs once', () => {
    let n = 0;
    const fake = { addEventListener: () => { n++; } };
    startHudPointerFocus(fake);
    startHudPointerFocus(fake);
    assert.equal(n, 2); // the focus keeper and the wait ender
});

test('BE0: a press on the notes search field (a minigame text box) is not cancelled, and it takes focus and typing', () => {
    const box = document.createElement('div');
    box.className = 'minigame-container';
    const search = document.createElement('input');
    search.type = 'text';
    box.appendChild(search);
    document.body.appendChild(box);
    assert.equal(press(search), false, 'the press keeps its default (focus)');
    search.focus();
    assert.equal(document.activeElement, search);
    for (const ch of 'fw') {
        const kd = new dom.window.KeyboardEvent('keydown', { key: ch, bubbles: true, cancelable: true });
        search.dispatchEvent(kd);
        assert.equal(kd.defaultPrevented, false, `${ch} is not cancelled on its way to the field`);
        if (!kd.defaultPrevented) search.value += ch;
    }
    assert.equal(search.value, 'fw');
    box.remove();
});

test('BE0: range sliders and other typing controls inside a HUD root keep their press (drag still works)', () => {
    const panel = makePanel();
    for (const make of [
        () => { const r = document.createElement('input'); r.type = 'range'; return r; },
        () => document.createElement('textarea'),
        () => document.createElement('select'),
        () => { const d = document.createElement('div'); d.contentEditable = 'true'; d.setAttribute('contenteditable', 'true'); return d; }
    ]) {
        const el = make();
        const inner = document.createElement('span');
        if (el.tagName === 'DIV') el.appendChild(inner);
        panel.container.appendChild(el);
        assert.equal(press(el), false, `${el.tagName} ${el.type || ''} keeps its default`);
        if (el.tagName === 'DIV') assert.equal(press(inner), false, 'a child of a contenteditable too');
    }
    panel.destroy();
});

test('review S1: with a minigame open, Esc passes the panel by even with focus on its toggle (and on the phone sheet)', () => {
    const panel = makePanel();
    panel.setCollapsed(false);
    const toggle = panel.container.querySelector('.objectives-toggle');
    toggle.focus();
    dom.window.MinigameFramework = { currentMinigame: { id: 'lockpick' } };
    try {
        const r = esc();
        assert.equal(panel.isCollapsed, false, 'the panel stays open');
        assert.equal(r.prevented, false);
        assert.equal(r.reachedBubble, true, 'the Esc travels on to the minigame');
    } finally {
        delete dom.window.MinigameFramework;
        toggle.blur();
        panel.destroy();
    }
});
