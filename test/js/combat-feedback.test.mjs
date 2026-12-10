// combat-feedback.js (Slice 2): hit-stop restores the animation clock, never writes velocity, calls onEnd once,
// is skipped while paused; poiseBreak places its number at the given y or 44 px above the sprite.
// Run with: bin/test-js test/js/combat-feedback.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

const { hitStop, isHitStopped, poiseBreak } = await import(engineModuleUrl('systems/combat-feedback.js'));

function clock() {
    const c = { now: 0, timers: [] };
    c.delayedCall = (ms, fn) => { const t = { at: c.now + ms, fn, dead: false, remove() { t.dead = true; } }; c.timers.push(t); return t; };
    c.tick = (ms) => { c.now += ms; for (const t of c.timers) if (!t.dead && t.at <= c.now) { t.dead = true; t.fn(); } };
    return c;
}
const spriteWith = (scale = 1) => ({ x: 50, y: 200, anims: { timeScale: scale }, body: { velocity: { x: 7, y: 9 }, setVelocity() { throw new Error('velocity written'); } } });

test('hit-stop freezes the animation, then restores the previous timeScale and calls onEnd once', () => {
    const c = clock(); const s = spriteWith(1.5); let ended = 0;
    hitStop([s], 80, () => ended++, { timeApi: c });
    assert.equal(s.anims.timeScale, 0);
    assert.equal(isHitStopped(s), true);
    c.tick(79); assert.equal(ended, 0);
    c.tick(2);
    assert.equal(s.anims.timeScale, 1.5);
    assert.equal(isHitStopped(s), false);
    assert.equal(ended, 1);
    c.tick(500); assert.equal(ended, 1);
});

test('hit-stop never writes velocity', () => {
    const c = clock(); const s = spriteWith();
    hitStop(s, 50, null, { timeApi: c }); c.tick(60);
    assert.deepEqual(s.body.velocity, { x: 7, y: 9 });
});

test('hit-stop is skipped while paused and still calls onEnd', () => {
    const c = clock(); const s = spriteWith(); let ended = 0;
    const r = hitStop([s], 80, () => ended++, { timeApi: c, paused: true });
    assert.equal(r, null); assert.equal(s.anims.timeScale, 1); assert.equal(ended, 1);
});

test('an overlapping hit-stop leaves the held sprite alone, so it is never stuck at 0', () => {
    const c = clock(); const s = spriteWith(); let ended = 0;
    hitStop([s], 80, null, { timeApi: c });
    hitStop([s], 80, () => ended++, { timeApi: c });
    assert.equal(ended, 1, 'the second call has nothing to hold and ends at once');
    c.tick(100);
    assert.equal(s.anims.timeScale, 1);
});

test('cancel restores at once', () => {
    const c = clock(); const s = spriteWith(); let ended = 0;
    hitStop([s], 80, () => ended++, { timeApi: c }).cancel();
    assert.equal(s.anims.timeScale, 1); assert.equal(ended, 1);
});

test('poiseBreak puts the number at the given y, else sprite.y - 44', () => {
    const shown = []; const played = [];
    const deps = { effects: { flashTint() {} }, sound: { play: (k) => played.push(k) }, numbers: { show: (...a) => shown.push(a) } };
    const s = spriteWith();
    poiseBreak(s, 30, { ...deps, y: 120 });
    poiseBreak(s, 30, deps);
    assert.deepEqual(shown, [[50, 120, 30, 'poise'], [50, 156, 30, 'poise']]);
    assert.deepEqual(played.slice(0, 2), ['punch_swipe_cross', 'hit_impact']);
});
