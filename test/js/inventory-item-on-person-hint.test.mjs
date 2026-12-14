// PQ S8 U1: with an item's tray menu open, a tap that lands on a person dismisses the menu and says where to go
// ("Talk to <name> to hand it over."), instead of nothing. A tap on empty floor stays silent. Item-on-object is untouched.
// Aims: fun with minimal friction; EH tone: plain, short, no riddle; the toast is UI text, not a spoken line.
// Run with: node test/js/inventory-item-on-person-hint.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { itemOnPersonText, itemOnPersonHint, openInventoryItemMenu } = await import(pathToFileURL(join(js, 'systems/inventory-menu.js')).href);
const { showInteractionMenu, isInteractionMenuOpen } = await import(pathToFileURL(join(js, 'ui/interaction-menu.js')).href);

test('the text names the person, with a plain fallback', () => {
    assert.equal(itemOnPersonText('Tomasz Wrona'), 'Talk to Tomasz Wrona to hand it over.');
    assert.equal(itemOnPersonText(''), 'Talk to them to hand it over.');
    assert.equal(itemOnPersonText(undefined), 'Talk to them to hand it over.');
});

test('hint: a person under the tap gets the toast; floor and sprites without an id do not', () => {
    const toasts = [];
    const w = {
        npcAtClientPoint: (x) => (x === 5 ? { npcId: 'wrona' } : x === 6 ? {} : null),
        npcManager: { getNPC: () => ({ displayName: 'Tomasz Wrona' }) },
        gameAlert: (...a) => toasts.push(a)
    };
    assert.equal(itemOnPersonHint(w, 5, 0), true);
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0][0], 'Talk to Tomasz Wrona to hand it over.');
    assert.equal(itemOnPersonHint(w, 6, 0), false);
    assert.equal(itemOnPersonHint(w, 9, 0), false);
    assert.equal(itemOnPersonHint({}, 5, 0), false, 'no bridge, no throw');
    assert.equal(toasts.length, 1);
});

test('the open menu hands its dismissing tap to the hint, and the menu closes either way', () => {
    const got = [];
    showInteractionMenu([{ label: 'Examine', onSelect() {} }], 10, 10, 'Item', { onOutsideTap: (x, y) => got.push([x, y]) });
    assert.equal(isInteractionMenuOpen(), true);
    const overlay = document.getElementById('be-interaction-menu-overlay');
    overlay.dispatchEvent(new dom.window.MouseEvent('pointerdown', { clientX: 77, clientY: 88, bubbles: true }));
    assert.equal(isInteractionMenuOpen(), false);
    assert.deepEqual(got, [[77, 88]]);
    // a hint that throws never breaks the dismiss
    showInteractionMenu([{ label: 'Examine', onSelect() {} }], 10, 10, 'Item', { onOutsideTap: () => { throw new Error('x'); } });
    document.getElementById('be-interaction-menu-overlay').dispatchEvent(new dom.window.MouseEvent('pointerdown', { clientX: 1, clientY: 1, bubbles: true }));
    assert.equal(isInteractionMenuOpen(), false);
    // no handler: the old behaviour
    showInteractionMenu([{ label: 'Examine', onSelect() {} }], 10, 10, 'Item');
    document.getElementById('be-interaction-menu-overlay').dispatchEvent(new dom.window.MouseEvent('pointerdown', { clientX: 1, clientY: 1, bubbles: true }));
    assert.equal(isInteractionMenuOpen(), false);
});

test('the tray menu passes the hint as its outside-tap handler', () => {
    let opts = null;
    const el = { scenarioData: { id: 'x', name: 'Memo', takeable: false }, alt: 'Memo' };
    window.inventory = { items: [el] };
    const ok = openInventoryItemMenu(el, 1, 1, { ctx: { inventoryItems: [el] }, showInteractionMenu: (e, x, y, t, o) => { opts = o; } });
    if (ok) assert.equal(typeof opts.onOutsideTap, 'function');
});
