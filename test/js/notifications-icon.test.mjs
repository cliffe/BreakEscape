// gameAlert's options.icon: a clue icon drawn as an img with alt="" by DOM calls, beside plain text.
// Run with: bin/test-js test/js/notifications-icon.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = process.env.SWEEP_JS_ROOT || join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { gameAlert, RECENT_TOAST_MS } = await import(pathToFileURL(join(js, 'systems/notifications.js')).href);
const settle = () => new Promise((r) => setTimeout(r, RECENT_TOAST_MS + 30));   // info toasts paint after RECENT_TOAST_MS
const reset = () => { document.body.innerHTML = '<div id="notification-container"></div>'; };

test('gameAlert with options.icon draws an img with alt="" and keeps the message as plain text', async () => {
    reset();
    gameAlert('Badge <b>log</b>', 'info', 'Noted', 0, { icon: '/break_escape/assets/icons/deduction/keypad.png' });
    await settle();
    const msg = document.querySelector('.notification-message');
    const img = msg.querySelector('img');
    assert.ok(img, 'the icon');
    assert.equal(img.getAttribute('alt'), '');
    assert.equal(img.getAttribute('src'), '/break_escape/assets/icons/deduction/keypad.png');
    assert.equal(msg.querySelectorAll('img').length, 1);
    assert.equal(msg.querySelector('b'), null, 'text stays text');
    assert.equal(msg.textContent, 'Badge <b>log</b>');
});

test('gameAlert without an icon draws no img, and an icon never turns the toast into html', async () => {
    reset();
    gameAlert('Plain', 'info', 'Noted', 0);
    await settle();
    assert.equal(document.querySelector('.notification img'), null);
    reset();
    gameAlert('<img src=x onerror="window.__p=1">', 'info', 'Noted', 0, { icon: '/a.png' });
    await settle();
    assert.equal(document.querySelectorAll('.notification-message img').length, 1, 'only ours');
    assert.equal(document.querySelector('.notification-message').textContent, '<img src=x onerror="window.__p=1">');
});
