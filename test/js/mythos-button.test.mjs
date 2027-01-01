// The Mythos HUD button and armed mode (ui/mythos-button.js, systems/mythos-cast.js). Real source on
// jsdom; info-label and the console builder's mythos-run.js are stubs.
// Run with: node test/js/mythos-button.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mythosTmp } from './mythos-harness.mjs';

const { imp, root } = await mythosTmp();
const B = await imp('ui/mythos-button.js');

const HTML = '<!doctype html><body><div id="combat-buttons"><div id="hud-block-button"></div><div id="hud-punch-button"></div></div></body>';
function setup({ cfg = { name: 'Mythos', cry: 'Mythos!', tokens: 12000 }, html = HTML } = {}) {
    const dom = new JSDOM(html, { url: 'http://localhost/' });
    const w = dom.window;
    w.setInterval = () => 1;
    w.clearInterval = () => {};
    const api = { cfg, mythosConfig: () => api.cfg };
    const gun = { holstered: 0, holster() { this.holstered++; } };
    w.playerGun = gun;
    const h = B.startMythosButton({ api, doc: w.document, w });
    return { w, d: w.document, api, h, gun, btn: () => w.document.getElementById('hud-mythos-button') };
}
const escape = (w) => w.document.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

test('no assistant in the mission: nothing on the page changes', () => {
    const { d, h } = setup({ cfg: null });
    assert.equal(h, null);
    assert.equal(d.body.outerHTML, new JSDOM(HTML).window.document.body.outerHTML);
});

test('the button joins the row, left of Block, with its label and pressed state', () => {
    const { d, btn } = setup();
    assert.equal(d.getElementById('combat-buttons').firstElementChild, btn());
    assert.equal(btn().getAttribute('aria-label'), 'Mythos — M, 12000 tokens left');
    assert.equal(btn().getAttribute('aria-pressed'), 'false');
    assert.equal(btn().querySelector('.mythos-tokens'), null, 'the token bar shows the count, not a badge');
});

test('the count goes to the token bar, once the health display is there', () => {
    const { w, api, h } = setup();
    const seen = [];
    api.mythosMeter = () => ({ name: 'Mythos', left: api.cfg.tokens, start: 3200, perJob: 1400 });
    h.refresh();   // no health display yet: nothing breaks
    w.healthUI = { setTokens: (m) => seen.push(m.left) };
    api.cfg = { ...api.cfg, tokens: 1800 };
    h.refresh();
    assert.deepEqual(seen, [1800]);
});

test('the name is text, never markup', () => {
    const { btn } = setup({ cfg: { name: '<img src=x>', cry: '!', tokens: 5 } });
    assert.equal(btn().querySelector('img'), null);
    assert.equal(btn().querySelector('.combat-button-label').textContent, '<img src=x>');
});

test('press arms and holsters the gun; press again or Escape goes back to the hand', () => {
    const { w, btn, gun, h } = setup();
    btn().click();
    assert.equal(h.cast.armed(), true);
    assert.equal(btn().getAttribute('aria-pressed'), 'true');
    assert.ok(btn().classList.contains('armed'));
    assert.ok(w.document.body.classList.contains('mythos-armed'));
    assert.equal(gun.holstered, 1);
    btn().click();
    assert.equal(h.cast.armed(), false);
    btn().click();
    escape(w);
    assert.equal(h.cast.armed(), false);
    assert.equal(btn().getAttribute('aria-pressed'), 'false');
});

test('Escape inside a minigame is left to the minigame', () => {
    const { w, btn, h } = setup();
    btn().click();
    w.MinigameFramework = { currentMinigame: {} };
    escape(w);
    assert.equal(h.cast.armed(), true);
});

test('a mission with no fighting gets a row of its own', () => {
    const { d, btn } = setup({ html: '<!doctype html><body></body>' });
    assert.equal(btn().parentElement.id, 'combat-buttons');
    assert.equal(d.querySelectorAll('#combat-buttons > *').length, 1);
});

test('its caption lets a press through to what is under it', () => {
    const { w, btn } = setup();
    globalThis.__hudLabels = [];
    btn().dispatchEvent(new w.MouseEvent('mouseenter'));
    assert.deepEqual(globalThis.__hudLabels, [{ text: 'Mythos — M, 12000 tokens left', opts: { passThrough: true } }]);
});

test('gun draw, punch, block and the keys disarm', () => {
    const src = (p) => readFileSync(`${root}/${p}`, 'utf8');
    assert.match(src('systems/player-gun.js'), /draw\(\) \{ if \(drawn\) return; w\.mythosCast\?\.disarm\?\.\(\);/);
    assert.equal(src('ui/hud.js').match(/window\.mythosCast\?\.disarm\(\)/g).length, 2);
    assert.match(src('core/player.js'), /key === 'f' \|\| key === 'q'\) window\.mythosCast\?\.disarm\(\)/);
});

test('three buttons move the strip edge only when Mythos is there', () => {
    const css = readFileSync(`${root}/../css/hud.css`, 'utf8');
    assert.match(css, /body:has\(#hud-mythos-button\) #inventory-container \{\s*right: 312px;/);
    assert.match(css, /body:has\(#combat-buttons\) #inventory-container \{\s*right: 220px;/);
});
