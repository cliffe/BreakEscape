// A long coded string in the paper popup (gameDisplay) gets the note viewer's Copy button: the first
// tap on a wall note opens this popup, not the note viewer (m10's Margin Strip on a phone).
// The real notifications.js, popup-keys.js and note-markdown.js against jsdom.
// Run with: node test/js/game-display-coded-copy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { wireCodedCopy } from '../../public/break_escape/js/utils/note-markdown.js';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
await import(dataUrl(readFileSync(join(js, 'ui/popup-keys.js'), 'utf8')));
window.wireCodedCopy = wireCodedCopy;   // as main.js does
const N = await import(dataUrl(readFileSync(join(js, 'systems/notifications.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/modal-stack.js'), 'utf8'))}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl('export const fullScreenPanelOpen = () => false;')}'`)));

const $ = (s) => document.querySelector(s);
const run = 'QWJj'.repeat(50) + 'MTIzZA==';
const reset = () => document.querySelectorAll('.game-display-overlay').forEach((o) => o._gameDisplayClose());
const settle = () => new Promise((r) => setTimeout(r, 0));

test('main.js publishes the helper the popup calls', () => {
    assert.match(readFileSync(join(js, 'main.js'), 'utf8'), /^window\.wireCodedCopy = wireCodedCopy;$/m);
});

for (const html of [false, true]) {
    test(`a click copies the whole string and the popup stays open (html: ${html})`, async () => {
        reset();
        let copied = null;
        document.execCommand = () => { copied = document.activeElement.value; return true; };
        N.gameDisplay(`Pinned to the wall:\n${run}\nJ.`, 'Strip', { html });
        const button = $('.game-display-body .note-coded-copy');
        assert.equal($('.game-display-body .note-coded').textContent, run);
        button.click();
        await settle();
        assert.equal(copied, run);
        assert.equal(button.textContent, 'Copied');
        assert.ok($('.game-display-overlay'));
        assert.equal(document.activeElement, button);
    });
}

for (const html of [false, true]) {
    test(`a wrapped key is copied whole, with its line breaks (html: ${html})`, async () => {
        reset();
        let copied = null;
        document.execCommand = () => { copied = document.activeElement.value; return true; };
        const key = ['-----BEGIN EXAMPLE KEY-----', 'QWJj'.repeat(16), 'x+Y/'.repeat(16), 'MTIzZA==', '-----END EXAMPLE KEY-----'].join('\n');
        N.gameDisplay(`Pinned to the wall:\n${key}\nJ.`, 'Strip', { html });
        const buttons = document.querySelectorAll('.game-display-body .note-coded-copy');
        assert.equal(buttons.length, 1);
        buttons[0].click();
        await settle();
        assert.equal(copied, key);
        assert.equal(buttons[0].textContent, 'Copied');
        assert.equal(document.querySelectorAll('.game-display-body .note-coded br').length, 4);   // still on five lines
    });
}

test('Tab reaches the button and Enter on it does not close the popup', () => {
    reset();
    N.gameDisplay(run, 'Strip');
    const press = (key) => {
        const ev = new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        document.activeElement.dispatchEvent(ev);
        return ev;
    };
    press('Tab');
    assert.equal(document.activeElement, $('.note-coded-copy'));
    assert.equal(press('Enter').defaultPrevented, false);   // left to the browser: it clicks the button
    assert.ok($('.game-display-overlay'));
});

test('author text stays text beside a coded string, and an ordinary note is untouched', () => {
    reset();
    N.gameDisplay(`<img src=x onerror=1> & ${run}`, 'Strip');
    assert.equal($('.game-display-body img'), null);
    assert.ok($('.game-display-body').textContent.startsWith(`<img src=x onerror=1> & ${run}`));
    reset();
    N.gameDisplay('Meet me at 9.', 'Note');
    assert.equal($('.note-coded-copy'), null);
    assert.equal($('.game-display-body').textContent, 'Meet me at 9.');
});
