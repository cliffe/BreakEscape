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
  const rule = css.match(/@media \(max-height: 500px\) and \(orientation: landscape\) \{\s*body\.hud-compact #hud-info-label \{([^}]*)\}/);
  assert.ok(rule, 'the short landscape rule is there');
  assert.match(rule[1], /left: 16px/);
  assert.match(rule[1], /transform: none/);
  assert.match(rule[1], /max-width: calc\(min\(340px, 40vw\) \/ var\(--hud-zoom, 1\)\)/);
  // 844x390: the box ends short of the player sprite at the centre
  assert.ok(16 + Math.min(340, 0.4 * 844) < 844 / 2 - 32);
});
