// A press right after a panel closes must not act on the world under the X.
// Run with: node --test test/js/world-click-guard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { swallowWorldPressAfterClose, GUARD_MS } from '../../public/break_escape/js/core/world-click-guard.js';

const js = new URL('../../public/break_escape/js/', import.meta.url);
const read = (rel) => readFileSync(new URL(rel, js), 'utf8');

test('a press inside the guard window after a close is swallowed', () => {
    assert.equal(swallowWorldPressAfterClose(1000 + 10, 1000), true);
    assert.equal(swallowWorldPressAfterClose(1000 + GUARD_MS - 1, 1000), true);
});

test('a press after the window, or with no close on record, goes through', () => {
    assert.equal(swallowWorldPressAfterClose(1000 + GUARD_MS, 1000), false);
    assert.equal(swallowWorldPressAfterClose(5000, 1000), false);
    assert.equal(swallowWorldPressAfterClose(5000, undefined), false);
    assert.equal(swallowWorldPressAfterClose(5000, null), false);
});

test('a clock that went backwards never swallows', () => {
    assert.equal(swallowWorldPressAfterClose(900, 1000), false);
});

test('reads the global stamp by default', () => {
    globalThis.__minigameClosedAt = performance.now();
    assert.equal(swallowWorldPressAfterClose(), true);
    globalThis.__minigameClosedAt = performance.now() - GUARD_MS - 50;
    assert.equal(swallowWorldPressAfterClose(), false);
    delete globalThis.__minigameClosedAt;
});

test('the manager stamps every close and the scene checks it after the minigame guard', () => {
    const mgr = read('minigames/framework/minigame-manager.js');
    const end = mgr.slice(mgr.indexOf('endMinigame(success, result) {'));
    assert.match(end.slice(0, 1500), /__minigameClosedAt = /);
    const game = read('core/game.js');
    assert.match(game, /import \{ swallowWorldPressAfterClose \} from '\.\/world-click-guard\.js'/);
    const down = game.indexOf("this.input.on('pointerdown'");
    const mg = game.indexOf('Minigame is running, ignoring main game click', down);
    const guard = game.indexOf('swallowWorldPressAfterClose()', down);
    const world = game.indexOf('Convert screen coordinates to world coordinates', down);
    assert.ok(down > 0 && mg > down && guard > mg && world > guard, 'guard sits between the minigame check and world handling');
});
