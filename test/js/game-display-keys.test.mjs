// Keyboard in the read-only popup (gameDisplay): Tab stays in it and Enter still closes it.
// The real notifications.js, modal-stack.js and popup-keys.js against jsdom.
// Run with: node test/js/game-display-keys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div>'
    + '<button id="opener">Open</button><div id="tray" tabindex="0">Tray</div></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const modalStack = dataUrl(readFileSync(join(js, 'ui/modal-stack.js'), 'utf8'));
await import(dataUrl(readFileSync(join(js, 'ui/popup-keys.js'), 'utf8')));   // sets window.displayPopupKeys, as main.js does
const N = await import(dataUrl(readFileSync(join(js, 'systems/notifications.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${modalStack}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl('export const fullScreenPanelOpen = () => false;')}'`)));

const $ = (s) => document.querySelector(s);
const popup = () => $('.game-display-overlay');
function key(k, { shift = false, repeat = false, target = document.activeElement } = {}) {
    const ev = new dom.window.KeyboardEvent('keydown', { key: k, shiftKey: shift, repeat, bubbles: true, cancelable: true });
    target.dispatchEvent(ev);
    // released at once: gameConfirm ignores keys still held when it opens
    window.dispatchEvent(new dom.window.KeyboardEvent('keyup', { key: k }));
    return ev;
}
function scrolls(el) {
    Object.defineProperty(el, 'scrollHeight', { value: 500, configurable: true });
    Object.defineProperty(el, 'clientHeight', { value: 100, configurable: true });
}
const reset = () => document.querySelectorAll('.game-confirm-overlay').forEach((o) => o._gameDisplayClose?.() ?? o.remove());
const inPopup = () => popup().contains(document.activeElement);

test('Tab and Shift+Tab stay in a short popup', () => {
    reset();
    N.gameDisplay('Rota note', 'Rota');
    for (const shift of [false, false, true, true]) {
        const ev = key('Tab', { shift });
        assert.equal(ev.defaultPrevented, true);
        assert.equal(document.activeElement, $('.game-modal-close'));
    }
});

test('Tab cycles the X and a scrolling body, from anywhere', () => {
    reset();
    N.gameDisplay('Long note', 'Rota');
    scrolls($('.game-display-body'));
    key('Tab');
    assert.equal(document.activeElement, $('.game-display-body'));
    key('Tab');
    assert.equal(document.activeElement, $('.game-modal-close'));
    key('Tab', { shift: true });
    assert.equal(document.activeElement, $('.game-display-body'));
    document.activeElement.blur();
    key('Tab', { target: document.body });
    assert.ok(inPopup());
    $('#tray').focus();
    key('Tab');
    assert.ok(inPopup());
});

test('Enter closes with no control focused, and focus goes back', async () => {
    reset();
    $('#opener').focus();
    const shown = N.gameDisplay('Note', 'T');
    document.activeElement.blur();
    key('Enter', { target: document.body, repeat: true });
    assert.ok(popup(), 'a held Enter does not close it');
    key('Enter', { target: document.body });
    await shown;
    assert.equal(popup(), null);
    assert.equal(document.activeElement, $('#opener'));
});

test('Enter on the scrolling body closes; on a control it is left to the control', async () => {
    reset();
    const shown = N.gameDisplay('<input id="f"> text', 'T', { html: true });
    for (const sel of ['#f', '.game-modal-close']) {
        assert.equal(key('Enter', { target: $(sel) }).defaultPrevented, false, sel);
        assert.ok(popup());
    }
    scrolls($('.game-display-body'));
    $('.game-display-body').tabIndex = 0;
    $('.game-display-body').focus();
    key('Enter');
    await shown;
    assert.equal(popup(), null);
});

test('a confirm over the popup keeps Enter and Tab', () => {
    reset();
    N.gameDisplay('Note', 'T');
    N.gameConfirm('Sure?', 'Yes', 'No');
    key('Enter', { target: document.body });
    assert.ok(popup());
    key('Tab');
    assert.ok(document.activeElement.classList.contains('game-confirm-ok'));
});

test('the Enter press that opens a popup does not close it', () => {
    reset();
    const open = () => N.gameDisplay('Note', 'T');
    window.addEventListener('keydown', open, true);
    key('Enter', { target: document.body });
    window.removeEventListener('keydown', open, true);
    assert.ok(popup());
});

test('a toast over the popup keeps the keys on its buttons, and Tab goes back to the note', () => {
    reset();
    N.gameDisplay('Note', 'T');
    N.showNotification('Saved', 'warning', 'T', 0, { action: { label: 'Show', onPress: () => {} } });
    for (const sel of ['.notification-action', '.notification-close']) {
        $(sel).focus();
        assert.equal(document.activeElement, $(sel), sel);
        assert.equal(key('Enter').defaultPrevented, false, sel);   // left to the button's own click
        assert.ok(popup());
    }
    key('Tab');
    assert.ok(inPopup());
    reset();
});

test('closing drops the key handler', () => {
    reset();
    N.gameDisplay('Note', 'T');
    $('.game-modal-close').click();
    $('#tray').focus();
    assert.equal(key('Tab').defaultPrevented, false);
    reset();
});
