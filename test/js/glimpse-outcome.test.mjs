// The glimpse's seenGlobal / missedGlobal pair and playNow (systems/glimpse.js, CL1): exactly one of the pair is set,
// once, seen only when the shape was on screen; playNow starts at once for a cameraLook and hands the outcome back.
// A fake scene (no Phaser, no DOM). Run: node test/js/glimpse-outcome.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { GLIMPSE, createGlimpse, glimpseOutcomePair, settleGlimpseOutcome, resetGlimpseWarnings } from '../../public/break_escape/js/systems/glimpse.js';

console.log = () => {};
console.warn = () => {};

const sprite = () => {
    const o = {};
    for (const k of ['setOrigin', 'setTint', 'setAlpha', 'setDepth', 'setCrop', 'setY', 'destroy']) o[k] = () => o;
    return o;
};
const gfx = () => ({ setDepth() { return this; }, clear() {}, lineStyle() {}, strokeEllipse() {}, destroy() {} });

function rig() {
    const w = { t: 0, room: 'rail', band: { x0: 0, y0: 800, x1: 1000, y1: 1200 }, globals: {}, writes: [], timers: [] };
    const handlers = {};
    const scene = {
        events: { on: (e, f) => { handlers[e] = f; }, once: (e, f) => { handlers[e] = f; }, off: (e) => { delete handlers[e]; } },
        textures: { exists: () => true, getFrame: () => ({ realWidth: 80, realHeight: 80 }), get: () => ({ has: () => true }) },
        add: { sprite, graphics: gfx }
    };
    const g = createGlimpse(scene, {
        now: () => w.t,
        setTimeout: (fn, ms) => { w.timers.push({ fn, at: w.t + ms }); return w.timers.length; },
        clearTimeout: () => {},
        room: () => w.room,
        rooms: () => ({ rail: { position: { x: 0, y: 400 }, map: { width: 20 } } }),
        player: () => ({ x: 300, y: 900 }),
        blockedBy: () => null,
        band: () => w.band,
        playSound: () => null,
        expectPanel: () => {},
        getGlobal: (n) => w.globals[n],
        setGlobal: (n, v) => { w.globals[n] = v; w.writes.push(n); }
    });
    // Frames: the scene's update (a live glimpse) and due timers (a held one)
    const run = (ms) => {
        const end = w.t + ms;
        while (w.t < end) {
            w.t += 16;
            handlers.update?.();
            const due = w.timers.filter((x) => x.at <= w.t);
            w.timers = w.timers.filter((x) => x.at > w.t);
            for (const x of due) x.fn();
        }
    };
    return { g, w, run, handlers };
}
const act = (o = {}) => ({ type: 'glimpse', room: 'rail', texture: 'deep_one', edgeY: 20.5, settleMs: 0, seenGlobal: 'seen', missedGlobal: 'missed', ...o });

test('the pair: two different names, or none', () => {
    assert.deepEqual(glimpseOutcomePair({ seenGlobal: 'a', missedGlobal: 'b' }), { seen: 'a', missed: 'b' });
    assert.equal(glimpseOutcomePair({ seenGlobal: 'a', missedGlobal: 'a' }), null, 'the same name would set both');
    assert.equal(glimpseOutcomePair({ seenGlobal: 'a' }), null);
    assert.equal(glimpseOutcomePair({}), null);
});

test('settle: exactly one, never both, not twice', () => {
    const g = {};
    const set = (n, v) => { g[n] = v; };
    const pair = { seen: 's', missed: 'm' };
    assert.equal(settleGlimpseOutcome(pair, true, (n) => g[n], set), 's');
    assert.equal(settleGlimpseOutcome(pair, false, (n) => g[n], set), null);
    assert.equal(settleGlimpseOutcome(pair, true, (n) => g[n], set), null);
    assert.deepEqual(g, { s: true });
    assert.equal(settleGlimpseOutcome(null, true, (n) => g[n], set), null);
});

test('standalone: played through on screen is seen, once', () => {
    resetGlimpseWarnings();
    const r = rig();
    assert.equal(r.g.play(act()), 'held');
    r.run(50);
    assert.equal(r.g.state(), 'playing');
    r.run(3000);
    assert.equal(r.g.state(), 'done');
    assert.deepEqual(r.w.writes, ['seen']);
});

test('standalone: every other ending is missed (view moved off, left, held too long, bad values, busy)', () => {
    // Started on screen, then the view went elsewhere before GLIMPSE.seenMs
    const a = rig();
    a.g.play(act()); a.run(50);
    a.w.band = { x0: 0, y0: 0, x1: 1000, y1: 300 };
    a.run(3000);
    assert.deepEqual(a.w.writes, ['missed']);
    // Left the room while held (off screen, so held)
    const b = rig();
    b.w.band = { x0: 0, y0: 0, x1: 1000, y1: 300 };
    b.g.play(act()); b.run(1000);
    assert.equal(b.g.state(), 'held');
    b.w.room = 'deck'; b.run(500);
    assert.deepEqual(b.w.writes, ['missed']);
    // Held longer than GLIMPSE.maxWaitMs
    const c = rig();
    c.w.band = { x0: 0, y0: 0, x1: 1000, y1: 300 };
    c.g.play(act()); c.run(GLIMPSE.maxWaitMs + 1000);
    assert.deepEqual(c.w.writes, ['missed']);
    // A value it cannot use, and a second glimpse while one is held
    const d = rig();
    assert.equal(d.g.play(act({ edgeY: 'low' })), 'bad');
    assert.deepEqual(d.w.writes, ['missed']);
    const e = rig();
    e.w.band = { x0: 0, y0: 0, x1: 1000, y1: 300 };
    e.g.play(act({ seenGlobal: 's1', missedGlobal: 'm1' }));
    assert.equal(e.g.play(act()), 'busy');
    assert.deepEqual(e.w.writes, ['missed']);
    // Without a pair nothing is written
    const f = rig();
    f.g.play(act({ seenGlobal: undefined, missedGlobal: undefined })); f.run(3000);
    assert.deepEqual(f.w.writes, []);
});

test('playNow: starts at once when on screen, hands seen back to its owner, writes nothing itself', () => {
    const r = rig();
    const ends = [];
    r.w.band = { x0: 0, y0: 0, x1: 1000, y1: 300 };
    assert.equal(r.g.playNow(act(), { onEnd: (seen, why) => ends.push([seen, why]) }), 'off screen');
    assert.equal(r.g.state(), null, 'nothing held or started');
    r.w.band = { x0: 0, y0: 800, x1: 1000, y1: 1200 };
    assert.equal(r.g.playNow(act(), { onEnd: (seen, why) => ends.push([seen, why]) }), 'playing');
    assert.equal(r.g.playNow(act(), {}), 'busy');
    r.run(3000);
    assert.deepEqual(ends, [[true, 'done']]);
    assert.deepEqual(r.w.writes, [], 'the owner settles the pair');
    // Stopped by its owner before seenMs: not seen
    const r2 = rig();
    const ends2 = [];
    r2.g.playNow(act(), { onEnd: (seen, why) => ends2.push([seen, why]) });
    r2.run(GLIMPSE.seenMs - 100);
    r2.g.stop('look pressed');
    assert.deepEqual(ends2, [[false, 'look pressed']]);
    // settleOutcome: the owner's write, guarded the same way
    assert.equal(r2.g.settleOutcome(act(), false), 'missed');
    assert.equal(r2.g.settleOutcome(act(), true), null);
    assert.deepEqual(r2.w.writes, ['missed']);
});

test('a gap between frames (a hidden tab) is not time seen', () => {
    for (const gap of [900, 5000]) {
        resetGlimpseWarnings();
        const r = rig();
        r.g.play(act()); r.run(48);
        r.w.t += gap;                                          // no frames while hidden; the clock runs on
        r.handlers.update?.();
        r.w.band = { x0: 0, y0: 0, x1: 1000, y1: 300 };
        r.run(3000);
        assert.deepEqual(r.w.writes, ['missed'], `${gap} ms gap`);
    }
});
