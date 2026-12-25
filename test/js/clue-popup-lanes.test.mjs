// Slice 6a: the clue popup's layer is the notify lane's first member (ui/hud-lanes.js), so a toast never lands under the card.
// Run with: bin/test-js test/js/clue-popup-lanes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { stackMembers, LANE_GAP, applyLanes } from '../../public/break_escape/js/ui/hud-lanes.js';

const here = dirname(fileURLToPath(import.meta.url));
const lanes = readFileSync(join(here, '../../public/break_escape/js/ui/hud-lanes.js'), 'utf8');
const css = readFileSync(join(here, '../../public/break_escape/css/hud.css'), 'utf8');

test('with a card in the lane the toasts start below it, one gap clear; with no card nothing moves', () => {
    const [clue, toasts] = stackMembers([80, 120, 0], 400);
    assert.equal(clue.offset, 0);
    assert.equal(toasts.offset, 80 + LANE_GAP);
    assert.equal(toasts.maxHeight, 400 - 80 - LANE_GAP);
    const [none, t2] = stackMembers([0, 120, 0], 400);
    assert.equal(none.offset, 0);
    assert.equal(t2.offset, 0, 'the lodge (no card) keeps its toasts where they were');
});

test('hud-lanes places #clue-popup-layer first in the notify lane and adds its height to the lane sums', () => {
    assert.match(lanes, /getElementById\('clue-popup-layer'\)/);
    assert.match(lanes, /const nHeights = \[clueFits \? clueShown : 0,/);
    assert.equal((lanes.match(/sum\(\[clueShown,/g) || []).length, 4);   // + the toasts waiting for a seen text
    assert.ok(!/clueEl\.style\.overflow/.test(lanes), 'the card flies out of the layer, so it is not clipped');
});

test('the layer is zoomed with the HUD, sits at the toasts z-index, and its card body does not take taps', () => {
    const zoomList = css.slice(0, css.indexOf('zoom: var(--hud-zoom, 1);'));
    assert.match(zoomList, /#clue-popup-layer/);
    assert.match(css, /#clue-popup-layer \{[^}]*z-index: 2001/);
    assert.match(css, /\.clue-popup-card > \.clue-popup-x \{[^}]*pointer-events: auto/);
});

// review R4 N2: the real applyLanes runs the short-lane path in jsdom (no layout: heights are set by hand)
function laneRig(cardH, vh) {
    const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
    const win = dom.window;
    Object.defineProperty(win, 'innerWidth', { value: 915, configurable: true });
    Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
    win.Element.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
    const doc = win.document;
    const layer = doc.createElement('div');
    layer.id = 'clue-popup-layer';
    const card = doc.createElement('div');
    Object.defineProperty(card, 'offsetHeight', { value: cardH, configurable: true });
    layer.appendChild(card);
    doc.body.appendChild(layer);
    const toasts = doc.createElement('div');
    toasts.id = 'notification-container';
    Object.defineProperty(toasts, 'scrollHeight', { value: 80, configurable: true });
    doc.body.appendChild(toasts);
    return { win, doc, layer, toasts };
}

test('review R4 N2: a lane shorter than the card (applyLanes, real path) yields the card and gives the toasts the lane', () => {
    const r = laneRig(100000, 412);
    applyLanes(r.doc, r.win);
    assert.equal(r.layer.dataset.yielded, '1');
    assert.equal(r.layer.style.visibility, 'hidden');
    const lane = r.win.__hudLanes?.lanes?.notify || null;
    assert.equal(parseInt(r.toasts.style.top, 10), parseInt(r.layer.style.top, 10), 'the toasts take the first slot');
    if (lane) assert.equal(parseInt(r.toasts.style.maxHeight, 10), lane.maxHeight);
    assert.ok(parseInt(r.toasts.style.maxHeight, 10) > 0);
    r.win.close();
});

test('review R4 N2: a card that fits is shown and pushes the toasts down by its height and one gap', () => {
    const r = laneRig(40, 412);
    applyLanes(r.doc, r.win);
    assert.equal(r.layer.dataset.yielded, undefined);
    assert.notEqual(r.layer.style.visibility, 'hidden');
    assert.equal(parseInt(r.toasts.style.top, 10) - parseInt(r.layer.style.top, 10), 40 + LANE_GAP);
    r.win.close();
});
