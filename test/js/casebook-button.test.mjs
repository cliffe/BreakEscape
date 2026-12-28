// The casebook's count (ui/casebook-button.js). Stage 3a: the HUD casebook button is gone (the Techniques
// button has its place); the casebook is in the kit, and its "new" count is a badge on its own tray slot.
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
    w.refreshInventoryTray = () => { state.refreshes = (state.refreshes || 0) + 1; };
    w.registerTrayRule = (rule) => { state.rule = rule; return () => { state.rule = null; }; };
    if (runtime) w.deductionRuntime = { unseenCount: () => state.count, loadSettled: () => new Promise((r) => { state.settle = r; }) };
    return { dom, w, d: w.document, state };
}
const btn = (d) => d.getElementById('hud-casebook-button');
const OTHER = { scenarioData: { type: 'lockpick', id: 'pick' } };


test('no HUD casebook button, ever: the casebook is in the kit', async () => {
    const { d, w } = setup({ count: 3, extra: '<div id="hud-menu-button"></div>' });
    startCasebookButton(d, w);
    await tick();
    assert.equal(btn(d), null);
    w.eventDispatcher.emit('inventory_changed', {});
    await tick();
    assert.equal(btn(d), null);
});

test('a button left from an older page is taken away', () => {
    const { d, w } = setup({ extra: '<div id="hud-casebook-button"></div>' });
    startCasebookButton(d, w);
    assert.equal(btn(d), null);
});

test('the casebook slot carries the new count; 0 is no badge; other items are left alone', () => {
    const { d, w, state } = setup({ count: 3 });
    startCasebookButton(d, w);
    assert.equal(typeof state.rule, 'function');
    assert.deepEqual(state.rule(CASEBOOK, w.inventory.items), { badge: 3 });
    assert.equal(state.rule(OTHER, w.inventory.items), null);
    state.count = 0;
    assert.equal(state.rule(CASEBOOK, w.inventory.items), null);
    assert.equal(badgeText(12), '9+');
    assert.equal(badgeText(9), '9');
});

test('no runtime, or a recon case file: no badge', () => {
    const a = setup({ runtime: false });
    startCasebookButton(a.d, a.w);
    assert.equal(a.state.rule(CASEBOOK, a.w.inventory.items), null);
    const recon = { scenarioData: { type: 'case-file', minigameData: { mode: 'recon' } } };
    const b = setup({ items: [recon] });
    startCasebookButton(b.d, b.w);
    assert.equal(b.state.rule(recon, b.w.inventory.items), null);
    assert.equal(heldCasebook(b.w), null);
});

test('intel and seen globals redraw the tray; an unrelated global does not; so does loadSettled', async () => {
    const { d, w, state } = setup({ count: 1 });
    startCasebookButton(d, w);
    const before = state.refreshes || 0;
    w.eventDispatcher.emit('global_variable_changed:need_hunger', {});
    await tick();
    assert.equal(state.refreshes || 0, before);
    w.eventDispatcher.emit('global_variable_changed:ded_seen:x_badge', {});
    w.eventDispatcher.emit('global_variable_changed:se_intel_y', {});
    await tick();
    assert.equal(state.refreshes, before + 1, 'batched to one redraw per tick');
    state.settle();
    await tick();
    assert.equal(state.refreshes, before + 2);
});

test('started twice: one rule, the same handle', () => {
    const { d, w } = setup();
    const a = startCasebookButton(d, w);
    const b = startCasebookButton(d, w);
    assert.equal(a, b);
});

test('the tray registry comes later: the rule is registered on the next event', async () => {
    const { d, w, state } = setup({ count: 2 });
    const reg = w.registerTrayRule;
    delete w.registerTrayRule;
    startCasebookButton(d, w);
    assert.equal(state.rule, undefined);
    w.registerTrayRule = reg;
    w.eventDispatcher.emit('game_loaded', {});
    await tick();
    assert.deepEqual(state.rule(CASEBOOK, w.inventory.items), { badge: 2 });
});
