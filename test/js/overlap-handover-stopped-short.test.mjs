// An overlap hand-over walk (a tap on an object drawn under another, e.g. the m09 rubber stamp
// under the hatch counter) used to arm nothing, so a walk that ended out of reach said nothing.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPendingTapUse } from '../../public/break_escape/js/systems/tap-pick.js';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const src = readFileSync(join(js, 'core/game.js'), 'utf8');

const stamp = () => ({ id: 'sorensen_stamp', active: true, visible: true, interactable: true });

function watcher(state, log) {
    return createPendingTapUse({
        inReach: () => state.inReach, isMoving: () => state.moving, use: () => log.push('used'),
        feet: () => ({ ...state.feet }), onBlocked: () => log.push('blocked'), onStoppedShort: () => log.push('short')
    });
}

test('hand-over walk ending out of reach says so, and uses nothing', () => {
    const log = [], state = { moving: true, inReach: false, feet: { x: 0, y: 0 } };
    const p = watcher(state, log);
    p.arm(stamp(), 0);
    state.moving = false; p.update(100); p.update(600);
    assert.deepEqual(log, ['short']);
});

test('hand-over walk ending in reach is silent and uses nothing', () => {
    const log = [], state = { moving: true, inReach: false, feet: { x: 0, y: 0 } };
    const p = watcher(state, log);
    p.arm(stamp(), 0);
    state.moving = false; state.inReach = true; p.update(100); p.update(600);
    assert.deepEqual(log, ['used'], 'the no-op use runs once; the real game passes () => {}');
});

test('game.js: the walkOnly branch of walkToObjectThenUse arms a stopped-short watcher', () => {
    const fn = src.slice(src.indexOf('function walkToObjectThenUse('));
    const walkOnly = fn.slice(fn.indexOf('if (walkOnly) {'), fn.indexOf('// A far object of another room'));
    assert.match(walkOnly, /pendingHandoverWalk\.arm\(obj, Date\.now\(\)\)/);
    const decl = src.slice(src.indexOf('const pendingHandoverWalk = createPendingTapUse({'));
    const body = decl.slice(0, decl.indexOf('});'));
    assert.match(body, /use: \(\) => \{\}/, 'nothing is used on arrival');
    assert.match(body, /onStoppedShort: \(\) => tapWalkStoppedShort\(\)/);
    assert.match(body, /onBlocked: \(\) => tapWalkBlocked\(\)/);
});

test('game.js: the watcher is updated each frame and cleared by a new tap and the E key', () => {
    assert.match(src, /pendingHandoverWalk\.update\(Date\.now\(\)\)/);
    assert.match(src, /pendingHandoverWalk\.clear\(\);   \/\/ \.\.\.and the overlap hand-over's walk/);
    assert.match(src, /window\.__clearPendingTapUse = \(\) => \{ pendingTapUse\.clear\(\); pendingCoverRepick = null; pendingHandoverWalk\.clear\(\);/);
});
