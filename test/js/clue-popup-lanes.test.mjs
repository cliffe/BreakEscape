// Slice 6a: the clue popup's layer is the notify lane's first member (ui/hud-lanes.js), so a toast never lands under the card.
// Run with: bin/test-js test/js/clue-popup-lanes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { stackMembers, LANE_GAP } from '../../public/break_escape/js/ui/hud-lanes.js';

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
    assert.equal((lanes.match(/sum\(\[clueShown,/g) || []).length, 3);
    assert.ok(!/clueEl\.style\.overflow/.test(lanes), 'the card flies out of the layer, so it is not clipped');
});

test('the layer is zoomed with the HUD, sits at the toasts z-index, and its card body does not take taps', () => {
    const zoomList = css.slice(0, css.indexOf('zoom: var(--hud-zoom, 1);'));
    assert.match(zoomList, /#clue-popup-layer/);
    assert.match(css, /#clue-popup-layer \{[^}]*z-index: 2001/);
    assert.match(css, /\.clue-popup-card > \.clue-popup-x \{[^}]*pointer-events: auto/);
});

test('review R3 M2: a lane shorter than the card gives the toasts the whole lane; the card yields', () => {
    const [clue, toasts] = stackMembers([120, 80, 0], 100);
    // the layout drops a card that does not fit (clueFits) before stacking, so the stack sees a 0 member
    const [c2, t2] = stackMembers([120 <= 100 ? 120 : 0, 80, 0], 100);
    assert.equal(c2.offset, 0);
    assert.equal(t2.offset, 0);
    assert.equal(t2.maxHeight, 100);
    assert.ok(toasts.maxHeight < 100, 'unguarded, the card would have eaten the lane (what the fix prevents)');
    assert.equal(clue.offset, 0);
    assert.match(lanes, /let clueShown = clueH;\s+if \(clueH > 0 && clueH > lanes\.notify\.maxHeight\) \{\s+clueShown = 0;/);
    assert.match(lanes, /clueEl\.dataset\.yielded = '1'/);
});
