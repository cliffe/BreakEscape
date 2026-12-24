// A tap on a "More below" label scrolls its box on, and never lands on what lies under it: the
// shared cue (utils/scroll-cue.js) and the "Interact with…" chooser (ui/interaction-menu.js).
// Run with: node test/js/more-below-tap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { pretendToBeVisual: true });
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
window.matchMedia = () => ({ matches: true });
const imp = (p) => import(pathToFileURL(join(js, p)).href);
const { attachMoreBelowCue } = await imp('utils/scroll-cue.js');
const { showInteractionMenu, closeInteractionMenu, isInteractionMenuOpen } = await imp('ui/interaction-menu.js');

// A box with 1000 px of content in a 300 px view
function sized(el, { view = 300, content = 1000 } = {}) {
    let top = 0;
    Object.defineProperties(el, {
        clientHeight: { configurable: true, get: () => view },
        scrollHeight: { configurable: true, get: () => content },
        scrollTop: { configurable: true, get: () => top, set: (v) => { top = Math.max(0, Math.min(v, content - view)); el.dispatchEvent(new window.Event('scroll')); } },
    });
    el.scrollBy = ({ top: d }) => { el.scrollTop = top + d; };
    return el;
}
function fire(el, type, { x = 200, y = 290, pointerType = 'touch' } = {}) {
    const ev = new window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
    Object.defineProperty(ev, 'pointerType', { value: pointerType });
    el.dispatchEvent(ev);
    return ev;
}
const tap = (el, o) => { fire(el, 'pointerdown', o); fire(el, 'pointerup', o); return fire(el, 'click', o); };
function box(size) {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const hits = [];
    const btn = document.createElement('button');
    btn.addEventListener('click', () => hits.push('button'));
    const text = document.createElement('p');
    text.addEventListener('click', () => hits.push('text'));
    el.append(btn, text);
    sized(el, size);
    const cue = attachMoreBelowCue(el);
    Object.defineProperty(cue.cue, 'offsetHeight', { get: () => 24 });
    cue.cue.getBoundingClientRect = () => ({ left: 170, right: 246, top: 276, bottom: 300, width: 76, height: 24 });
    return { el, btn, text, cue, hits };
}

test('a tap on the shared cue scrolls the box on, less the cue and an overlap', () => {
    const b = box();
    let through = 0;
    b.el.addEventListener('click', () => through++);
    tap(b.cue.cue);
    assert.equal(b.el.scrollTop, 300 - 24 - 32);
    assert.equal(through, 0, 'the tap goes no further');
});

test('taps reach the end; the second tap of a double tap never hits what came into place', () => {
    const b = box({ content: 500 });
    tap(b.cue.cue);
    assert.equal(b.el.scrollTop, 200, 'at the end');
    assert.equal(b.cue.cue.style.visibility, 'hidden');
    tap(b.btn);
    assert.deepEqual(b.hits, [], 'follow-on tap dropped');
    tap(b.btn, { x: 20, y: 20 });
    assert.deepEqual(b.hits, ['button'], 'a tap elsewhere works at once');
});

test('a finger just above the label counts; a mouse there does not, nor a tap on a control', () => {
    const b = box();
    tap(b.text, { y: 262, pointerType: 'mouse' });
    assert.deepEqual([b.el.scrollTop, b.hits], [0, ['text']]);
    tap(b.btn, { y: 262 });
    assert.deepEqual([b.el.scrollTop, b.hits], [0, ['text', 'button']]);
    tap(b.text, { y: 240 });
    assert.equal(b.el.scrollTop, 0, 'out of reach');
    tap(b.text, { y: 262 });
    assert.ok(b.el.scrollTop > 0);
});

test('destroy takes the listeners away', () => {
    const b = box();
    b.cue.destroy();
    tap(b.text);
    assert.equal(b.el.scrollTop, 0);
    assert.deepEqual(b.hits, ['text']);
});

const LONG = 'A shared whiteboard. '.repeat(12);
// The list exists only once the menu is built, so every element reports a tall list from the start
function chooser({ touch = true, n = 2, content = 500, disabled = false, shorten = true } = {}) {
    const proto = window.HTMLElement.prototype;
    const isList = (el) => el.classList.contains('be-im-list');
    Object.defineProperty(proto, 'scrollHeight', { configurable: true, get() { return isList(this) ? content : 0; } });
    Object.defineProperty(proto, 'clientHeight', { configurable: true, get() { return isList(this) ? 300 : 0; } });
    const picked = [];
    const list = Array.from({ length: n }, (_, i) => ({ label: `T${i}`, detail: LONG, disabled, onSelect: () => picked.push(i) }));
    showInteractionMenu(list, 200, 200, 'Interact with…', { touch, shorten });
    const listEl = document.querySelector('.be-im-list');
    sized(listEl, { content });
    return { picked, listEl, more: document.querySelector('.be-im-more'), menu: document.querySelector('#be-interaction-menu') };
}

test('chooser: a tap on "More below" scrolls the list and picks nothing', () => {
    const c = chooser();
    assert.equal(c.more.hidden, false);
    tap(c.more);
    assert.ok(c.listEl.scrollTop > 0);
    assert.equal(c.more.hidden, true, 'at the end');
    tap(document.querySelectorAll('.be-im-item')[1]);
    assert.deepEqual(c.picked, [], 'double tap picks nothing');
    fire(document.querySelector('#be-interaction-menu-overlay'), 'pointerdown');
    assert.ok(isInteractionMenuOpen(), 'nor does it close the menu');
    tap(document.querySelectorAll('.be-im-item')[1], { x: 20, y: 20 });
    assert.deepEqual(c.picked, [1]);
    closeInteractionMenu();
});

test('chooser: long descriptions are cut only in the room menu on touch, with several entries that do not fit', () => {
    for (const [opts, want] of [[{}, true], [{ touch: false }, false], [{ n: 1 }, false], [{ shorten: false }, false], [{ content: 300 }, false]]) {
        const c = chooser(opts);
        assert.equal(c.menu.classList.contains('be-im-short'), want, JSON.stringify(opts));
        closeInteractionMenu();
    }
});
