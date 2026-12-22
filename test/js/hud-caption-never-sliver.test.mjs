// Phone sweep F2: sideways (667x375) with the objectives open, the info caption showed as a 10 px
// strip (scrollHeight 42, clientHeight 10). The lanes measured it at the height they had clipped it
// to, so a caption squeezed once stayed squeezed. Now it is measured whole, and one taller than
// the whole message lane steps aside (hud-lane-yield) instead of showing as a sliver.
// Run with: node test/js/hud-caption-never-sliver.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.__hudLanesDisabled = true;
const L = await import(pathToFileURL(join(js, 'ui/hud-lanes.js')).href);

function setWindow(w, h) {
    Object.defineProperty(window, 'innerWidth', { value: w, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: h, configurable: true });
}
function rect(el, { left, top, width, height }, scrollHeight = height) {
    el.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top });
    Object.defineProperty(el, 'scrollHeight', { value: scrollHeight, configurable: true });
    return el;
}
function add(html) {
    const t = document.createElement('div');
    t.innerHTML = html;
    const el = t.firstElementChild;
    document.body.appendChild(el);
    return el;
}
// The sideways phone with the objectives panel open down to y 198 and Block/Punch from y 280
function rig({ captionShown, captionWhole }) {
    document.body.innerHTML = '';
    document.body.className = '';
    setWindow(667, 375);
    rect(add('<div class="objectives-panel"></div>'), { left: 20, top: 8, width: 627, height: 190 });
    rect(add('<div id="toggle-buttons-container"></div>'), { left: 600, top: 8, width: 60, height: 40 });
    rect(add('<div id="inventory-container"></div>'), { left: 0, top: 300, width: 667, height: 75 });
    rect(add('<div id="combat-buttons"></div>'), { left: 470, top: 280, width: 180, height: 75 });
    for (const id of ['notification-container', 'npc-bark-container', 'npc-speech-container']) {
        rect(add(`<div id="${id}"></div>`), { left: 0, top: 0, width: 0, height: 0 });
    }
    const caption = add('<div id="hud-info-label" class="visible"></div>');
    return rect(caption, { left: 30, top: 200, width: 600, height: captionShown }, captionWhole);
}

test('a caption clipped on an earlier pass is given its whole height back', () => {
    const caption = rig({ captionShown: 10, captionWhole: 42 });
    const { lanes } = L.applyLanes(document, window);
    assert.ok(lanes.message.maxHeight >= 42, `message lane ${lanes.message.maxHeight}px`);
    assert.ok(parseInt(caption.style.maxHeight, 10) >= 42, `caption max-height ${caption.style.maxHeight}`);
    assert.ok(!caption.classList.contains('hud-lane-yield'), 'it fits, so it shows');
});

test('a caption taller than the whole message lane steps aside, alone or not, and stays aside', () => {
    const caption = rig({ captionShown: 120, captionWhole: 120 });
    L.applyLanes(document, window);
    assert.ok(caption.classList.contains('hud-lane-yield'), 'no room for it: hidden, not a sliver');
    L.applyLanes(document, window);
    assert.ok(caption.classList.contains('hud-lane-yield'), 'the next pass keeps it aside (no flip)');
});

test('it comes back once the lane has room (objectives closed)', () => {
    const caption = rig({ captionShown: 120, captionWhole: 120 });
    L.applyLanes(document, window);
    assert.ok(caption.classList.contains('hud-lane-yield'));
    document.querySelector('.objectives-panel').getBoundingClientRect = () => ({ left: 20, top: 8, width: 200, height: 40, right: 220, bottom: 48, x: 20, y: 8 });
    setWindow(667, 600);
    L.applyLanes(document, window);
    assert.ok(!caption.classList.contains('hud-lane-yield'), 'room again: it shows');
    setWindow(1400, 1000);
});

test('item 8: on a phone held sideways the caption is a column at the left, clear of the player', () => {
  const css = readFileSync(new URL('../../public/break_escape/css/hud.css', import.meta.url), 'utf8');
  const rule = css.match(/@media \(max-height: 500px\) and \(orientation: landscape\) \{\s*body\.hud-compact #hud-info-label:not\(\.hud-caption-wide\) \{([^}]*)\}/);
  assert.ok(rule, 'the short landscape rule is there');
  assert.match(rule[1], /left: 16px/);
  assert.match(rule[1], /transform: none/);
  assert.match(rule[1], /max-width: calc\(min\(340px, 40vw\) \/ var\(--hud-zoom, 1\)\)/);
  // 844x390: the box ends short of the player sprite at the centre
  assert.ok(16 + Math.min(340, 0.4 * 844) < 844 / 2 - 32);
});

// The column must not hide a caption that fits at full width (m01 whiteboard, 844x390).
// Heights follow the class, and a caption stepped aside has no box, as in a browser.
function columnRig({ vw = 844, vh = 390, column, wide }) {
    document.body.innerHTML = '';
    document.body.className = '';
    setWindow(vw, vh);
    rect(add('<div class="objectives-panel"></div>'), { left: 20, top: 14, width: 480, height: 56 });
    rect(add('<div id="inventory-container"></div>'), { left: 0, top: 302, width: vw, height: 68 });
    for (const id of ['notification-container', 'npc-bark-container', 'npc-speech-container']) {
        rect(add(`<div id="${id}"></div>`), { left: 0, top: 0, width: 0, height: 0 });
    }
    const caption = add('<div id="hud-info-label" class="visible">Office Whiteboard</div>');
    const heights = { column, wide };
    const height = () => (caption.classList.contains('hud-lane-yield') ? 0
        : caption.classList.contains('hud-caption-wide') ? heights.wide : heights.column);
    caption.getBoundingClientRect = () => ({ left: 16, top: 180, width: height() ? 340 : 0, height: height(), right: 356, bottom: 180 + height() });
    Object.defineProperty(caption, 'scrollHeight', { get: height, configurable: true });
    const has = (c) => caption.classList.contains(c);
    return { caption, heights, state: () => [has('hud-caption-wide'), has('hud-lane-yield')] };
}

test('844x390: a caption too tall for the column goes full width and shows, without flipping', () => {
    const r = columnRig({ column: 250, wide: 60 });
    L.applyLanes(document, window);
    assert.deepEqual(r.state(), [true, false]);
    L.applyLanes(document, window);
    L.applyLanes(document, window);
    assert.deepEqual(r.state(), [true, false]);
});

test('a caption that fits the column keeps it', () => {
    const r = columnRig({ column: 60, wide: 30 });
    L.applyLanes(document, window);
    assert.deepEqual(r.state(), [false, false]);
});

test('too tall even at full width: it steps aside and stays aside', () => {
    const r = columnRig({ column: 320, wide: 250 });
    L.applyLanes(document, window);
    assert.deepEqual(r.state(), [true, true]);
    L.applyLanes(document, window);
    assert.deepEqual(r.state(), [true, true], 'the wide height is what is remembered');
});

test('new words or a hidden caption drop the full width', () => {
    const r = columnRig({ column: 320, wide: 250 });
    L.applyLanes(document, window);
    r.heights.column = 40;
    r.caption.textContent = 'Door';
    L.applyLanes(document, window);
    assert.deepEqual(r.state(), [false, false], 'new words are measured in the column again');
    r.heights.column = 250;
    r.heights.wide = 60;
    L.applyLanes(document, window);
    assert.deepEqual(r.state(), [true, false]);
    r.caption.classList.remove('visible');
    L.applyLanes(document, window);
    assert.deepEqual(r.state(), [false, false]);
});

test('off the column (portrait phone) nothing is widened', () => {
    const r = columnRig({ vw: 390, vh: 844, column: 800, wide: 60 });
    L.applyLanes(document, window);
    assert.deepEqual(r.state(), [false, true]);
    setWindow(1400, 1000);
});
