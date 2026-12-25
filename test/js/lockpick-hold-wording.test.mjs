// The lines a player reads before the first pin must say to press AND HOLD: a tap only nudges a pin.
// On phones the header instruction is hidden, so the feedback line under the lock has to carry it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dir = new URL('../../public/break_escape/js/minigames/lockpicking/', import.meta.url);
const read = (f) => readFileSync(new URL(f, dir), 'utf8');
const lines = (f) => [...read(f).matchAll(/updateFeedback\("([^"]+)"/g)].map((m) => m[1]);

const HOLD = /press and hold pins/i;
const ONE_LINE = 73; // characters the strip holds on one row at 844x390

test('opening line, and the line after switching from a key, say press and hold', () => {
    const opening = lines('lockpicking-game-phaser.js').filter((l) => /apply tension/i.test(l));
    const switched = lines('tool-manager.js').filter((l) => /apply tension/i.test(l));
    // One line with the binding glow, one for the 'feel' difficulty (no glow)
    assert.equal(opening.length, 2);
    assert.equal(switched.length, 2);
    for (const set of [opening, switched]) {
        assert.equal(set.filter((l) => /binding order/.test(l)).length, 1);
        assert.equal(set.filter((l) => /binding pin stays up/.test(l)).length, 1);
    }
    for (const l of [...opening, ...switched]) {
        assert.match(l, HOLD);
        assert.ok(l.length <= ONE_LINE, `${l.length} characters`);
    }
});

test('both ways of applying tension show the same line, and it says to hold the binding pin', () => {
    const applied = ['lock-graphics.js', 'pin-management.js']
        .flatMap((f) => lines(f).filter((l) => /binding pin/.test(l)));
    assert.equal(applied.length, 2);
    assert.equal(applied[0], applied[1]);
    assert.match(applied[0], /^Hold the binding pin, let go at the shear line/);
    assert.ok(applied[0].length <= ONE_LINE);
});

test('no lockpicking instruction tells a touch player to click a pin', () => {
    assert.doesNotMatch(read('lockpicking-game-phaser.js'), /hold click/i);
});

test('the lock canvas stops the long-press menu, since a pin is held to lift it', () => {
    const config = read('lockpicking-game-phaser.js').match(/const config = \{[\s\S]*?\n        \};/)[0];
    assert.match(config, /^\s*disableContextMenu: true,/m);
});
