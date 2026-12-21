// A press right after a panel closes must not act on the world under the X.
// Run with: node test/js/world-click-guard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { swallowWorldPressAfterClose, notePanelPress, GUARD_MS, PRESS_TO_CLOSE_MS } from '../../public/break_escape/js/core/world-click-guard.js';

const js = new URL('../../public/break_escape/js/', import.meta.url);
const read = (rel) => readFileSync(new URL(rel, js), 'utf8');

test('a press inside the guard window after a close is swallowed', () => {
    assert.equal(swallowWorldPressAfterClose(1000 + 10, 1000, 900), true);
    assert.equal(swallowWorldPressAfterClose(1000 + GUARD_MS - 1, 1000, 900), true);
});

test('a press after the window, or with no close on record, goes through', () => {
    assert.equal(swallowWorldPressAfterClose(1000 + GUARD_MS, 1000, 900), false);
    assert.equal(swallowWorldPressAfterClose(5000, 1000, 900), false);
    assert.equal(swallowWorldPressAfterClose(5000, undefined, 900), false);
    assert.equal(swallowWorldPressAfterClose(5000, null, 900), false);
});

test('a clock that went backwards never swallows', () => {
    assert.equal(swallowWorldPressAfterClose(900, 1000, 800), false);
});

test('reads the global stamps by default', () => {
    globalThis.__panelPressAt = performance.now() - 100;
    globalThis.__minigameClosedAt = performance.now();
    assert.equal(swallowWorldPressAfterClose(), true);
    globalThis.__minigameClosedAt = performance.now() - GUARD_MS - 50;
    assert.equal(swallowWorldPressAfterClose(), false);
    delete globalThis.__minigameClosedAt;
    delete globalThis.__panelPressAt;
});

// PX m10J: a guard's chat closed by itself 1.9 s after the pick; the tap 0.1-0.2 s later was lost
test('a close no press caused (a chat that ends on its own, Escape) does not swallow the next tap', () => {
    assert.equal(swallowWorldPressAfterClose(2000 + 100, 2000, 100), false, 'pick 1.9 s before the close');
    assert.equal(swallowWorldPressAfterClose(2000 + 100, 2000, undefined), false, 'no press on record (Escape)');
    assert.equal(swallowWorldPressAfterClose(2000 + 100, 2000, 2000 - PRESS_TO_CLOSE_MS), true, 'at the limit it still counts');
    assert.equal(swallowWorldPressAfterClose(2000 + 100, 2000, 2050), false, 'a press after the close is not its cause');
});

// R1 M1: a phone hang-up closes on click plus a 900 ms beat; the click stamp is the latest
test('a phone hang-up (click, then a 900 ms beat) still arms the guard', () => {
    assert.equal(swallowWorldPressAfterClose(3000 + 100, 3000, 3000 - 900), true);
    assert.equal(swallowWorldPressAfterClose(3000 + 100, 3000, 3000 - 1900), false, 'the m10J auto-close still does not');
});

test('notePanelPress stamps a press on a panel, never one on the game canvas', () => {
    delete globalThis.__panelPressAt;
    notePanelPress({ target: { tagName: 'CANVAS' } }, 500);
    assert.equal(globalThis.__panelPressAt, undefined);
    notePanelPress({ target: { tagName: 'BUTTON' } }, 600);
    assert.equal(globalThis.__panelPressAt, 600);
    notePanelPress({ target: { tagName: 'canvas' } }, 700);
    assert.equal(globalThis.__panelPressAt, 600);
    // R1 M2: a canvas inside a minigame (lockpicking, a portrait) is part of the panel
    const inside = { tagName: 'CANVAS', closest: (sel) => (sel === '.minigame-container' ? {} : null) };
    const game = { tagName: 'CANVAS', closest: () => null };
    notePanelPress({ target: game }, 800);
    assert.equal(globalThis.__panelPressAt, 600);
    notePanelPress({ target: inside }, 900);
    assert.equal(globalThis.__panelPressAt, 900);
    delete globalThis.__panelPressAt;
});

test('the manager stamps every close and the scene checks it after the minigame guard', () => {
    const mgr = read('minigames/framework/minigame-manager.js');
    const end = mgr.slice(mgr.indexOf('endMinigame(success, result) {'));
    assert.match(end.slice(0, 1500), /__minigameClosedAt = /);
    const game = read('core/game.js');
    assert.match(game, /import \{ swallowWorldPressAfterClose, notePanelPress \} from '\.\/world-click-guard\.js'/);
    assert.match(game, /document\.addEventListener\('pointerdown', notePanelPress, true\)/);
    assert.match(game, /document\.addEventListener\('click', notePanelPress, true\)/);
    const down = game.indexOf("this.input.on('pointerdown'");
    const mg = game.indexOf('Minigame is running, ignoring main game click', down);
    const guard = game.indexOf('swallowWorldPressAfterClose()', down);
    const world = game.indexOf('Convert screen coordinates to world coordinates', down);
    assert.ok(down > 0 && mg > down && guard > mg && world > guard, 'guard sits between the minigame check and world handling');
});
