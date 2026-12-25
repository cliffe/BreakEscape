// The open message's "More below" label (utils/scroll-cue.js on the reading pane), and a text
// thread opening at its newest message. jsdom has no layout, so sizes and rects are stubbed.
// Run with: node test/js/triage-pane-cue.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'triage-pane-cue-'));
cpSync(join(here, '../../public/break_escape/js'), join(root, 'js'), { recursive: true });
writeFileSync(join(root, 'package.json'), '{"type":"module"}');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
console.log = () => {};
console.warn = () => {};
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
window.gameState = { globalVariables: {} };

const observers = new Set();
class FakeResizeObserver {
    constructor(cb) { this.cb = cb; this.els = []; }
    observe(e) { this.els.push(e); observers.add(this); }
    disconnect() { observers.delete(this); }
}
globalThis.ResizeObserver = window.ResizeObserver = FakeResizeObserver;
const grow = (el) => { for (const o of [...observers]) if (o.els.includes(el)) o.cb(); };

// jsdom has no canvas: no pen unless a test hands one in
let pen = null;
window.HTMLCanvasElement.prototype.getContext = () => pen;

// Rects by class: the pane is 0 to 300, the pinned answer row starts at 200
let bubbleRects = [];
window.Element.prototype.getBoundingClientRect = function () {
    const r = (top, bottom) => ({ top, bottom, left: 0, right: 300, width: 300, height: bottom - top });
    if (this.classList.contains('mail-read-pane')) return r(0, 300);
    if (this.classList.contains('tri-actions-open')) return r(200, 300);
    if (this.classList.contains('tri-sms-bubble')) {
        const i = [...this.parentElement.querySelectorAll('.tri-sms-bubble')].indexOf(this);
        return r(...(bubbleRects[i] || [0, 0]));
    }
    return r(0, 0);
};

const { InboxTriageMinigame } = await import(pathToFileURL(join(root, 'js/minigames/inbox-triage/inbox-triage-minigame.js')));

const email = (id) => ({ id, from: { name: 'IT', address: 'it@ledgerwell.example' }, to: 'you@ledgerwell.example',
    subject: id, time: '08:05', body: 'Your laptop is ready.', truth: { isPhish: false, flags: [], whyFine: { default: 'Fine.' } } });
const text = (id, earlier) => ({ id, kind: 'sms', from: { name: 'Shauna' }, time: '09:00', body: 'New shift time.', earlier,
    truth: { isPhish: false, flags: [], whyFine: { default: 'Fine.' } } });

let scene = null;
let pane = null;
let content = 1000;
function open() {
    scene?.cleanup();
    document.body.innerHTML = '<div id="mg"></div>';
    const set = { id: 'cue', title: 'Cue', stage: 'mission', scoringProfile: 'analyst', feedbackMode: 'immediate',
        headerPanel: 'collapsed', outcome: { setGlobalPrefix: 'triage_', passPercent: 60 }, confirmPrompt: false,
        messages: [email('a'), email('b'), text('thread', [{ text: 'Monday message.', time: 'Mon' }]), text('single')] };
    scene = new InboxTriageMinigame(document.getElementById('mg'), { set, social: { triageSets: [set] } });
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    scene._start();
    pane = scene.reader.readPane;
    let top = 0;
    Object.defineProperties(pane, {
        clientHeight: { configurable: true, get: () => 300 },
        scrollHeight: { configurable: true, get: () => content },
        scrollTop: { configurable: true, get: () => top, set: (v) => { top = v; pane.dispatchEvent(new window.Event('scroll')); } }
    });
    return scene;
}
const click = (n) => n.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const pick = async (id) => { click(scene.container.querySelector(`.mail-row[data-id="${id}"]`)); await null; };
const cues = () => [...pane.querySelectorAll('.scroll-cue-below')];
const shown = () => cues()[0].style.display === 'block' && cues()[0].style.visibility === 'visible';

test('an open message that runs over is marked above the answer buttons until its end is in view', async () => {
    content = 1000; open(); await pick('a');
    assert.equal(cues().length, 1);
    assert.ok(cues()[0].parentElement.classList.contains('tri-actions-open'), 'on the pinned row');
    assert.equal(cues()[0].style.bottom, '100%', 'above it, not over the buttons');
    assert.ok(shown());
    pane.scrollTop = 700;
    assert.equal(cues()[0].style.visibility, 'hidden', 'gone at the end: the last line is clear');
});

test('a message that fits has no label; rotate, resize and growth update it', async () => {
    content = 300; open(); await pick('a');
    assert.equal(cues()[0].style.display, 'none');
    content = 600; window.dispatchEvent(new window.Event('resize'));
    assert.ok(shown(), 'after a resize');
    content = 300; window.dispatchEvent(new window.Event('resize'));
    assert.equal(cues()[0].style.display, 'none');
    content = 600; grow(pane.querySelector('.tri-actions'));
    assert.ok(shown(), 'content grew with no new node');
});

test('each message gets its own label, the old one is dropped, and close leaves none', async () => {
    content = 1000; open(); await pick('a');
    const old = scene._paneCue;
    await pick('b');
    assert.notEqual(scene._paneCue, old);
    assert.equal(cues().length, 1);
    assert.equal(old.cue.isConnected, false);
    scene.cleanup();
    assert.equal(pane.querySelectorAll('.scroll-cue-below').length, 0);
});

test('an answered message keeps a label at the foot of the pane', async () => {
    content = 1000; open(); await pick('a');
    scene._lockAnswer('a', { verdict: 'trust', action: 'trust', chips: [] });
    scene.reader.render();
    assert.equal(cues().length, 1);
    assert.equal(cues()[0].parentElement, pane);
    assert.equal(pane.lastElementChild, cues()[0]);
});

test('a thread opens showing its newest message; one too tall starts at the top of the view', async () => {
    content = 1000; open();
    bubbleRects = [[20, 180], [190, 260]];
    await pick('thread');
    assert.equal(pane.scrollTop, 60, 'just far enough to clear the answer row');
    open(); bubbleRects = [[20, 180], [190, 500]];
    await pick('thread');
    assert.equal(pane.scrollTop, 182, 'its start at the top');
    open(); bubbleRects = [[20, 80], [90, 160]];
    await pick('thread');
    assert.equal(pane.scrollTop, 0, 'already in view');
});

test('a single message opens at the top', async () => {
    content = 1000; open(); bubbleRects = [[190, 500]];
    await pick('single');
    assert.equal(pane.scrollTop, 0);
    await pick('a');
    assert.equal(pane.scrollTop, 0);
});

// Layout for the content measure: the last bubble or card holds the lowest text, `low` px down the content
async function withText(low, id, height = 24) {
    content = low + 40; // padding and a card frame run on below the text
    open();
    const proto = window.Element.prototype;
    const rect = proto.getBoundingClientRect;
    proto.getBoundingClientRect = function () {
        if (this.matches('.tri-sms-time')) return { top: low - 20 - pane.scrollTop, bottom: low - pane.scrollTop, left: 0, right: 300, width: 300, height: 20 };
        return rect.call(this);
    };
    Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', { configurable: true,
        get() { return this.classList.contains('scroll-cue') ? height : 0; } });
    await pick(id);
    return () => { proto.getBoundingClientRect = rect; delete window.HTMLElement.prototype.offsetHeight; };
}

test('padding and card frame below the text bring no label; hidden text does', async () => {
    bubbleRects = [];
    let restore = await withText(190, 'thread'); // ends above the answer row at 200
    assert.equal(cues()[0].style.display, 'none');
    restore();
    restore = await withText(260, 'thread');
    assert.ok(shown());
    pane.scrollTop = 60; // the text now ends on the row: only frame is left below
    assert.equal(cues()[0].style.visibility, 'hidden');
    restore();
});

test('answered: no label once the last text is in view, whatever the label line adds', async () => {
    bubbleRects = [];
    const restore = await withText(500, 'thread');
    scene._lockAnswer('thread', { verdict: 'trust', action: 'trust', chips: [] });
    scene.reader.render();
    // the card's own words have no box here, so the newest time is the lowest text
    pane.scrollTop = 0; window.dispatchEvent(new window.Event('resize'));
    assert.ok(shown());
    pane.scrollTop = 200; // text ends at the pane's foot, 40 px of frame and the label line below
    assert.equal(cues()[0].style.visibility, 'hidden');
    restore();
});

test('a reopened answered thread puts the newest bubble above the label', async () => {
    content = 1000; bubbleRects = []; const restore = await withText(900, 'a');
    scene._lockAnswer('thread', { verdict: 'trust', action: 'trust', chips: [] });
    bubbleRects = [[20, 80], [190, 300]];
    pane.style.borderBottom = '2px solid';
    pane.style.paddingBottom = '8px';
    await pick('thread');
    assert.equal(pane.scrollTop, 34, 'border 2, padding 8, label 24');
    pane.style.cssText = '';
    restore();
});

test('Back on the verdict sheet returns focus without scrolling the pane', () => {
    open();
    let asked;
    scene.sheet = { el: document.createElement('div'), returnFocus: { focus: (o) => { asked = o; } } };
    scene._closeSheet(true);
    assert.deepEqual(asked, { preventScroll: true });
});

// The pane test's font: 15 px above the baseline, 3 below in the text box; a g, p or y is drawn 4 below
const fakePen = { measureText: (t) => ({ fontBoundingBoxDescent: 3, actualBoundingBoxDescent: /[gpy]/.test(t) ? 4 : 0 }) };

// The newest time's line box ends `under` px below the answer row, its text box 3 px higher than that
async function rowAtFoot(under, words) {
    const rangeProto = window.Range.prototype;
    const had = rangeProto.getBoundingClientRect;
    rangeProto.getBoundingClientRect = function () {
        const host = this.startContainer.nodeType === 3 ? this.startContainer.parentElement : this.startContainer;
        const box = host.getBoundingClientRect();
        return host.matches('.tri-sms-time') ? { top: box.bottom - 21, bottom: box.bottom - 3, height: 18 } : { top: 0, bottom: 0, height: 0 };
    };
    const restore = await withText(200 + under, 'thread');
    for (const t of pane.querySelectorAll('.tri-sms-time')) t.textContent = words;
    window.dispatchEvent(new window.Event('resize'));
    return () => { restore(); if (had) rangeProto.getBoundingClientRect = had; else delete rangeProto.getBoundingClientRect; };
}

test('the blank under the letters brings no label; a letter or its tail under the row does', async () => {
    bubbleRects = [];
    pen = fakePen;
    let restore = await rowAtFoot(4, 'Device Mac'); // baseline 2 px above the row
    assert.equal(cues()[0].style.display, 'none');
    restore();
    restore = await rowAtFoot(4, 'Laptop, typing'); // tails 2 px under the row
    assert.ok(shown(), 'descenders');
    restore();
    restore = await rowAtFoot(7, 'Device Mac'); // the letters themselves 1 px under
    assert.ok(shown(), 'letters');
    restore();
    pen = null;
    restore = await rowAtFoot(4, 'Device Mac'); // no canvas: the line box decides
    assert.ok(shown(), 'no measure');
    restore();
});
