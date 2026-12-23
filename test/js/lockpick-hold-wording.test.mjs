// The lines a player reads before the first pin must say to press AND HOLD: a tap only nudges a pin.
// On phones the header instruction is hidden, so the feedback line under the lock has to carry it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dir = new URL('../../public/break_escape/js/minigames/lockpicking/', import.meta.url);
const read = (f) => readFileSync(new URL(f, dir), 'utf8');
const lines = (f) => [...read(f).matchAll(/updateFeedback\("([^"]+)"/g)].map((m) => m[1]);

const HOLD = /press and hold a pin/i;

test('opening line, and the line after switching from a key, say press and hold', () => {
    const opening = lines('lockpicking-game-phaser.js').filter((l) => /apply tension/i.test(l));
    const switched = lines('tool-manager.js').filter((l) => /apply tension/i.test(l));
    assert.equal(opening.length, 1);
    assert.equal(switched.length, 1);
    for (const l of [...opening, ...switched]) assert.match(l, HOLD);
});

test('both ways of applying tension show the same line, and it says press and hold', () => {
    const applied = ['lock-graphics.js', 'pin-management.js']
        .flatMap((f) => lines(f).filter((l) => /^Tension applied/.test(l)));
    assert.equal(applied.length, 2);
    assert.equal(applied[0], applied[1]);
    assert.match(applied[0], HOLD);
});

test('no lockpicking instruction tells a touch player to click a pin', () => {
    assert.doesNotMatch(read('lockpicking-game-phaser.js'), /hold click/i);
});
