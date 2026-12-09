// The casebook HUD button (ui/casebook-button.js): mount, row order, badge, click, refresh events.
// Real source and the real event dispatcher against jsdom; info-label is stubbed (the real one pulls in seven modules).
// Run with: bin/test-js test/js/casebook-button.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'casebook-button-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('ui/info-label.js', 'export function setHudLabel(t) { globalThis.__label = t; }\nexport function clearHudLabel() { globalThis.__label = null; }\n');
copy('systems/forced-minigame-guard.js');
copy('systems/npc-events.js');
copy('ui/casebook-button.js');
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { startCasebookButton, heldCasebook, badgeText } = await imp('ui/casebook-button.js');
const { default: NPCEventDispatcher } = await imp('systems/npc-events.js');

const tick = () => new Promise((r) => setTimeout(r, 0));
const CASEBOOK = { scenarioData: { type: 'case-file', id: 'cb', minigameData: { mode: 'deduction' } } };

function setup({ items = [CASEBOOK], runtime = true, anchor = true, count = 0, extra = '' } = {}) {
    const dom = new JSDOM(`<!doctype html><body>${anchor ? `<div id="music-widget-btn-anchor">${extra}</div>` : ''}</body>`);
    const w = dom.window;
    const state = { count, opened: [], settle: null };
    w.inventory = { items };
    w.eventDispatcher = new NPCEventDispatcher();
    w.MinigameFramework = { currentMinigame: null };
    w.handleObjectInteraction = (el) => state.opened.push(el);
    if (runtime) w.deductionRuntime = { unseenCount: () => state.count, loadSettled: () => new Promise((r) => { state.settle = r; }) };
    return { dom, w, d: w.document, state };
}
const btn = (d) => d.getElementById('hud-casebook-button');
const badge = (d) => btn(d).querySelector('.tray-badge');

test('started after game_loaded: the button and badge show with no event', () => {
    const { d, w } = setup({ count: 3 });
    startCasebookButton(d, w);
    assert.ok(btn(d));
    assert.equal(badge(d).textContent, '3');
    assert.notEqual(badge(d).style.display, 'none');
    assert.equal(btn(d).getAttribute('aria-label'), 'Casebook: 3 new');
    assert.ok(btn(d).classList.contains('vm-controls-hud-btn'));
});

test('no button without a held deduction case-file, or without a runtime; appears when one is held', async () => {
    const a = setup({ items: [{ scenarioData: { type: 'case-file', minigameData: { mode: 'recon' } } }, { scenarioData: { type: 'lockpick' } }] });
    startCasebookButton(a.d, a.w);
    assert.equal(btn(a.d), null);
    const b = setup({ runtime: false });
    startCasebookButton(b.d, b.w);
    assert.equal(btn(b.d), null);
    const c = setup({ items: [] });
    startCasebookButton(c.d, c.w);
    assert.equal(btn(c.d), null);
    c.w.inventory.items.push(CASEBOOK);
    c.w.eventDispatcher.emit('inventory_changed', {});
    await tick();
    assert.ok(btn(c.d));
});

test('badge text follows unseenCount: 0 hides it, 12 reads 9+', async () => {
    const { d, w, state } = setup({ count: 0 });
    startCasebookButton(d, w);
    assert.equal(badge(d).style.display, 'none');
    assert.equal(btn(d).getAttribute('aria-label'), 'Casebook');
    state.count = 12;
    w.eventDispatcher.emit('global_variable_changed:se_intel_x', {});
    await tick();
    assert.equal(badge(d).textContent, '9+');
    assert.equal(badgeText(9), '9');
    state.count = 0;
    w.eventDispatcher.emit('minigame_ended', {});
    await tick();
    assert.equal(badge(d).style.display, 'none');
});

test('the row reads VM, music, casebook, menu whichever mounts first', () => {
    // Menu already there: inserted before it. Menu not there yet: appended, and CSS order puts the menu last.
    const menu = '<div id="hud-menu-button"></div>';
    const { d, w } = setup({ extra: `<div id="vm-controls-btn"></div><div id="music-widget-btn"></div>${menu}` });
    startCasebookButton(d, w);
    const ids = [...d.getElementById('music-widget-btn-anchor').children].map((e) => e.id);
    assert.deepEqual(ids, ['vm-controls-btn', 'music-widget-btn', 'hud-casebook-button', 'hud-menu-button']);
    const css = readFileSync(join(here, '../../public/break_escape/css/hud.css'), 'utf8');
    for (const [id, n] of [['#vm-controls-btn', 0], ['#music-widget-btn', 1], ['#hud-casebook-button', 2], ['#hud-menu-button', 3]]) {
        assert.ok(new RegExp(`${id} \\{ order: ${n}; \\}`).test(css), `${id} order ${n}`);
    }
});

test('click opens the held casebook; Enter and Space too; ignored while a minigame is open or a forced one blocks', () => {
    const { d, w, state } = setup();
    startCasebookButton(d, w);
    btn(d).click();
    assert.deepEqual(state.opened, [CASEBOOK]);
    for (const key of ['Enter', ' ']) btn(d).dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true }));
    assert.equal(state.opened.length, 3);
    w.MinigameFramework.currentMinigame = { params: {} };
    btn(d).click();
    assert.equal(state.opened.length, 3, 'ignored while a minigame is open');
});

test('forced minigame guard: a disableClose minigame blocks (the guard reads the global window)', async () => {
    const { d, w, state } = setup();
    startCasebookButton(d, w);
    globalThis.window = { MinigameFramework: { currentMinigame: { params: { disableClose: true } } } };
    w.MinigameFramework.currentMinigame = null;
    btn(d).click();
    delete globalThis.window;
    assert.equal(state.opened.length, 0);
});

test('only intel and seen globals refresh; an unrelated global change does not; the loadSettled refresh mounts it', async () => {
    const { d, w, state } = setup({ count: 1 });
    startCasebookButton(d, w);
    state.count = 5;
    w.eventDispatcher.emit('global_variable_changed:need_hunger', {});
    await tick();
    assert.equal(badge(d).textContent, '1', 'unrelated change: no refresh');
    w.eventDispatcher.emit('global_variable_changed:ded_seen:x_badge', {});
    await tick();
    assert.equal(badge(d).textContent, '5');
    state.count = 2;
    state.settle();
    await tick();
    assert.equal(badge(d).textContent, '2');
});

test('a missing anchor is not an error; a later refresh mounts the button', async () => {
    const { d, w } = setup({ anchor: false });
    startCasebookButton(d, w);
    assert.equal(btn(d), null);
    d.body.insertAdjacentHTML('beforeend', '<div id="music-widget-btn-anchor"></div>');
    w.eventDispatcher.emit('game_loaded', {});
    await tick();
    assert.ok(btn(d));
    assert.equal(heldCasebook(w), CASEBOOK);
});

test('a pointer press does not take focus, so Space after the board closes does not reopen it (M1)', () => {
    const { d, w, state } = setup({ count: 1 });
    startCasebookButton(d, w);
    const down = new w.MouseEvent('mousedown', { bubbles: true, cancelable: true });
    btn(d).dispatchEvent(down);
    assert.equal(down.defaultPrevented, true, 'mousedown default (focus) is prevented');
    btn(d).click();
    assert.equal(state.opened.length, 1);
    // The board closes and the manager restores focus to document.activeElement (nothing here): a Space on the body opens nothing.
    d.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    d.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    assert.notEqual(d.activeElement, btn(d));
    assert.equal(state.opened.length, 1, 'no reopen');
    // Keyboard use still works once the button is focused on purpose.
    btn(d).dispatchEvent(new w.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    assert.equal(state.opened.length, 2);
});

test('started twice: one button, the same handle (m2)', () => {
    const { d, w } = setup({ count: 1 });
    const a = startCasebookButton(d, w);
    const b = startCasebookButton(d, w);
    assert.equal(a, b);
    assert.equal(d.querySelectorAll('#hud-casebook-button').length, 1);
});
