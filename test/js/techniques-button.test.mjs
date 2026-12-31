// The Techniques HUD button (ui/techniques-button.js, INVENTORY_PLAN.md stage 3a): shown only while a
// technique card is held, its badge the cards not yet looked at (systems/laptop-badges.js, real), one
// press to the Techniques page with or without a laptop, and nothing while a minigame is open.
// Real source and the real event dispatcher against jsdom; info-label is stubbed (the real one pulls in seven modules).
// Run with: node test/js/techniques-button.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'techniques-button-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('ui/info-label.js', 'export function setHudLabel(t) { globalThis.__label = t; }\nexport function clearHudLabel() { globalThis.__label = null; }\n');
copy('systems/forced-minigame-guard.js');
copy('systems/npc-events.js');
copy('systems/laptop-badges.js');
copy('systems/heard-techniques.js');
copy('ui/techniques-button.js');
const imp = (rel) => import(pathToFileURL(join(dir, rel)));

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const T = await imp('ui/techniques-button.js');
const badges = await imp('systems/laptop-badges.js');
const { default: NPCEventDispatcher } = await imp('systems/npc-events.js');

const tick = () => new Promise((r) => setTimeout(r, 0));
const card = (key, extra = {}) => ({ scenarioData: { type: 'technique_card', id: `card_${key}`, technique_card: key, name: `Technique: ${key}`, ...extra } });
let game = 0;

function setup({ items = [card('urgency')], anchor = true, menu = true } = {}) {
    const w = window;
    const d = document;
    delete w.__techniquesButtonStarted;
    delete w.techniquesButton;
    delete w.heardTechniques;
    d.body.innerHTML = anchor ? `<div id="music-widget-btn-anchor">${menu ? '<div id="hud-menu-button"></div>' : ''}</div>` : '';
    badges.resetForTests();
    w.localStorage.clear();
    w.breakEscapeConfig = { gameId: ++game, assetsPath: '/a' };
    w.inventory = { items: [...items] };
    w.eventDispatcher = new NPCEventDispatcher();
    w.laptopBadges = badges.laptopBadges;
    const state = { opened: [] };
    w.MinigameFramework = { currentMinigame: null };
    w.laptopNotebook = { open: (opts) => { state.opened.push(opts); return true; } };
    return { w, d, state };
}
const btn = () => document.getElementById(T.TECHNIQUES_BUTTON_ID);
const badge = () => btn().querySelector('.tray-badge');

test('no technique card held: no button, so a mission without cards shows none', () => {
    const { d, w } = setup({ items: [{ scenarioData: { type: 'keycard', id: 'k' } }] });
    T.startTechniquesButton(d, w);
    assert.equal(btn(), null);
    assert.equal(document.querySelector('.techniques-page'), null);
});

test('a held card: the button sits before the menu in the top-right row, with a label and whole-number art', () => {
    const { d, w } = setup();
    T.startTechniquesButton(d, w);
    assert.ok(btn());
    assert.equal(btn().nextElementSibling?.id, 'hud-menu-button');
    assert.equal(btn().getAttribute('role'), 'button');
    assert.equal(btn().getAttribute('tabindex'), '0');
    assert.equal(btn().getAttribute('aria-label'), 'Techniques');
    assert.ok(btn().classList.contains('vm-controls-hud-btn'));
    const img = btn().querySelector('img');
    assert.equal(img.getAttribute('src'), `/a/objects/${T.ICON_FILE}`);
    assert.notEqual(T.ICON_FILE, 'technique_card.png', 'its own icon, not the card face');
    assert.equal(img.alt, '');
    btn().dispatchEvent(new window.Event('mouseenter'));
    assert.equal(globalThis.__label, 'Techniques');
});

test('the badge counts cards not looked at, and goes when the Notebook clears them', async () => {
    const { d, w } = setup();
    badges.ensureListening(w);   // seeds the held card: not new
    T.startTechniquesButton(d, w);
    assert.equal(badge().style.display, 'none');
    w.inventory.items.push(card('cover'), card('shared'));
    w.eventDispatcher.emit('inventory_changed', {});
    await tick();
    assert.equal(badge().textContent, '2');
    assert.notEqual(badge().style.display, 'none');
    assert.equal(btn().getAttribute('aria-label'), 'Techniques: 2 new');
    badges.clear('techniques', w);   // what the Notebook does when its page is looked at
    await tick();
    assert.equal(badge().style.display, 'none');
    assert.equal(btn().getAttribute('aria-label'), 'Techniques');
});

test('a card no longer held is not counted; the last card gone takes the button away', async () => {
    const { d, w } = setup();
    badges.ensureListening(w);
    T.startTechniquesButton(d, w);
    w.inventory.items.push(card('cover'));
    w.eventDispatcher.emit('inventory_changed', {});
    await tick();
    assert.equal(badge().textContent, '1');
    w.inventory.items = w.inventory.items.filter((it) => it.scenarioData.id !== 'card_cover');
    w.eventDispatcher.emit('inventory_changed', {});
    await tick();
    assert.equal(badge().style.display, 'none');
    w.inventory.items = [];
    w.eventDispatcher.emit('inventory_changed', {});
    await tick();
    assert.equal(btn(), null);
});

test('click, Enter and Space open the Techniques page from the HUD; no laptop needed', () => {
    const { d, w, state } = setup();
    T.startTechniquesButton(d, w);
    btn().click();
    btn().dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    btn().dispatchEvent(new window.KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    assert.equal(state.opened.length, 3);
    assert.deepEqual(state.opened[0], { from: 'hud' });
    assert.equal(w.inventory.items.some((it) => it.scenarioData.laptopDesktop), false);
    assert.equal(typeof w.techniquesButton.open, 'function');
    w.techniquesButton.open();
    assert.equal(state.opened.length, 4);
});

test('nothing opens while a minigame or a forced minigame is up', () => {
    const { d, w, state } = setup();
    T.startTechniquesButton(d, w);
    w.MinigameFramework.currentMinigame = { _sceneType: 'person-chat' };
    btn().click();
    assert.equal(state.opened.length, 0);
    w.MinigameFramework.currentMinigame = null;
    btn().click();
    assert.equal(state.opened.length, 1);
});

test('a pointer press leaves focus where it was (mousedown is cancelled)', () => {
    const { d, w } = setup();
    T.startTechniquesButton(d, w);
    const e = new window.MouseEvent('mousedown', { bubbles: true, cancelable: true });
    btn().dispatchEvent(e);
    assert.equal(e.defaultPrevented, true);
});

test('started before the HUD anchor exists: mounts on the next refresh; a second start is the same one', async () => {
    const { d, w } = setup({ anchor: false });
    const a = T.startTechniquesButton(d, w);
    assert.equal(btn(), null);
    d.body.innerHTML = '<div id="music-widget-btn-anchor"></div>';
    w.eventDispatcher.emit('minigame_ended', {});
    await tick();
    assert.ok(btn());
    assert.equal(T.startTechniquesButton(d, w), a);
});

test('a hostile card name never reaches the button as markup', async () => {
    const { d, w } = setup({ items: [card('x', { name: '<img src=x onerror=alert(1)>' })] });
    T.startTechniquesButton(d, w);
    assert.equal(btn().querySelectorAll('img').length, 1);
});

test('a technique only heard of shows the button, with no badge; a game with neither has none', async () => {
    const { d, w } = setup({ items: [] });
    w.ApiClient = { get: async () => ({ heardTechniques: { tailgate: { name: 'Tailgating', worksOn: { class: 'talk' } } } }) };
    T.startTechniquesButton(d, w);
    assert.equal(btn(), null);
    await w.heardTechniques.add('tailgate');
    await tick();
    assert.ok(btn());
    assert.equal(badge().style.display, 'none');
});
