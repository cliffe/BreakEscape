// The player's seat mount and step off judge progress over a window of frames against the distance
// a free walk would cover, not a flat 0.25 px a frame. Pure helper; no browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
const { playerWalkStalled, walkStalled, walkOrIdle, frameSeconds } = await import('../../public/break_escape/js/systems/seating.js');

const SPEED = 90;   // MOUNT_SPEED

// Feed one frame per entry of `steps` (px gained that frame); returns the frame index that stalled, or -1.
function run(steps, dt, d0 = 60) {
    const rec = { hist: [] };
    let d = d0;
    for (let i = 0; i < steps.length; i++) {
        d -= steps[i];
        if (playerWalkStalled(rec, d, dt, SPEED)) return i;
    }
    return -1;
}

test('a free walk at 60 fps and at 20 fps never stalls', () => {
    assert.equal(run(Array(30).fill(1.5), 1 / 60), -1);
    assert.equal(run(Array(10).fill(4.5), 1 / 20), -1);
});

test('a slow but moving approach at 20 fps (0.9 px a frame, a fifth of free speed) is not stuck', () => {
    assert.equal(run(Array(12).fill(0.9), 1 / 20), -1);
});

test('frames that ran no physics step (0 px) between moving frames are averaged out', () => {
    // 20 fps loop, fixed 60 Hz steps: a frame now and then advances nothing. The flat check counted a run of these.
    const steps = [4.5, 0, 0, 0, 0, 0, 0, 4.5, 4.5, 0, 0, 0, 0, 0, 0, 4.5, 4.5, 0];
    assert.equal(run(steps, 1 / 20, 80), -1);
});

test('a body pinned against something (about 0.1 px a frame) stalls once a full window has passed', () => {
    const i = run(Array(30).fill(0.1), 1 / 60);
    assert.equal(i, 8, 'the ninth frame, the first with a full window');
});

test('no stall is reported before a full window of frames', () => {
    assert.equal(run(Array(8).fill(0), 1 / 60), -1);
});

test('the expected distance is capped by the distance left, so the last approach is not judged stuck', () => {
    const rec = { hist: [] };
    let stalled = false;
    for (let i = 0; i < 12; i++) stalled = playerWalkStalled(rec, 3 - Math.min(i * 0.3, 2.9), 1 / 20, SPEED);
    assert.equal(stalled, false);
});

test('walkStalled is the shared check: the NPC walk constants (4 ticks, 0.25) and the player constants differ only by arguments', () => {
    const rec = { hist: [] };
    let r = false;
    for (let i = 0; i < 5; i++) r = walkStalled(rec, 20 - i * 0.1, 0.05, 70, 4, 0.25);
    assert.equal(r, true, 'a 0.1 px a tick crawl stalls the NPC window (needs 0.25 of 3.5 px)');
    const rec2 = { hist: [] };
    for (let i = 0; i < 5; i++) r = walkStalled(rec2, 20 - i * 1.5, 0.05, 70, 4, 0.25);
    assert.equal(r, false);
});

test('dt matters both ways: 0.4 px a frame is a free-ish walk at 60 fps but a stall at 20 fps', () => {
    assert.equal(run(Array(12).fill(0.4), 1 / 60), -1, '0.4 px of the 1.5 px a 60 fps frame should cover passes the 15% bar');
    assert.equal(run(Array(12).fill(0.4), 1 / 20), 8, 'the same 0.4 px against the 4.5 px a 20 fps frame should cover stalls');
    assert.equal(run(Array(12).fill(1.5), 1 / 20), -1, 'and 1.5 px a frame at 20 fps (a third of free speed) is fine');
});

test('frameSeconds reads the real loop: scene.game.loop, scene.sys.game.loop, or window.game (the Scene) sys.game.loop', () => {
    const saved = window.game;
    try {
        window.game = undefined;
        assert.equal(frameSeconds({ scene: { game: { loop: { delta: 50 } } } }), 0.05, 'the player scene game loop');
        assert.equal(frameSeconds({ scene: { sys: { game: { loop: { delta: 25 } } } } }), 0.025, 'the scene sys.game loop');
        window.game = { sys: { game: { loop: { delta: 40 } } } };   // window.game is the Scene in the live game
        assert.equal(frameSeconds({}), 0.04, 'the live fallback: window.game.sys.game.loop');
        assert.equal(frameSeconds({ scene: { game: { loop: { delta: 1000 } } } }), 0.25, 'a hitch is clamped');
        window.game = { loop: { delta: 99 } };   // the old, wrong shape: the Scene has no .loop
        assert.equal(frameSeconds({}), 1 / 60, 'no loop found: one physics step');
    } finally { window.game = saved; }
});

// A display of `hz` runs frames faster than the 60 Hz physics step: the feet move only on the frames where
// the fixed-step accumulator ran a step. Returns { plays, moving } after `frames` frames of walkOrIdle.
function simulateDisplay(hz, frames, { pinnedFrom = Infinity } = {}) {
    const plays = [];
    const player = { direction: 'down', isMoving: false,
        anims: { currentAnim: null, play(k) { plays.push(k); this.currentAnim = { key: k }; }, animationManager: { exists: () => true } } };
    const rec = {}, f = { x: 0, y: 0 };
    const dt = 1 / hz, stepS = 1 / 60;
    let acc = 0;
    const gaps = [];
    let run = 0;
    for (let i = 0; i < frames; i++) {
        acc += dt;
        const stepped = acc >= stepS - 1e-9;
        if (stepped) acc -= stepS;
        if (stepped && i < pinnedFrom) f.y += 1.5;
        run = stepped ? 0 : run + 1;
        gaps.push(run);
        walkOrIdle(rec, player, f, 0, 1, dt);
    }
    return { plays, moving: player.isMoving, maxGap: Math.max(...gaps) };
}

for (const hz of [60, 75, 120, 144, 165, 240, 360]) {
    test(`a free walk at ${hz} Hz plays walk once and never idles (no restart on frames with no physics step)`, () => {
        const r = simulateDisplay(hz, 120);
        assert.deepEqual(r.plays, ['walk-down'], `plays: ${r.plays.join()} (longest run of no-step frames ${r.maxGap})`);
        assert.equal(r.moving, true);
    });
}

test('144 Hz really has runs of two or more frames without a physics step (the pattern the test feeds)', () => {
    assert.ok(simulateDisplay(144, 120).maxGap >= 2);
});

for (const hz of [20, 60, 144, 240]) {
    test(`a body pinned from frame 10 at ${hz} Hz drops to idle once, after about two physics steps`, () => {
        const r = simulateDisplay(hz, 300, { pinnedFrom: Math.round(hz / 6) });
        assert.deepEqual(r.plays, ['walk-down', 'idle-down']);
        assert.equal(r.moving, false);
    });
}

// The sprite lags the body by a frame: velocity set in one frame shows as movement a frame later. The first
// walkOrIdle call has no earlier position, so it counts as moved; the second reads the same spot (one still
// frame), the third reads the first step. That one still frame must not idle at 30 fps or below, where a
// frame is already the whole two-step time threshold (the two-still-frame rule is what holds it).
for (const hz of [10, 17, 20, 30, 60]) {
    test(`a walk from rest with the sprite one frame late does not blink to idle at ${hz} fps`, () => {
        const plays = [];
        const player = { direction: 'down', isMoving: false,
            anims: { currentAnim: null, play(k) { plays.push(k); this.currentAnim = { key: k }; }, animationManager: { exists: () => true } } };
        const rec = {}, f = { x: 0, y: 0 };
        for (let i = 0; i < 30; i++) {
            if (i >= 2) f.y += 1.5 * 60 / hz;   // two frames at rest, then moving
            walkOrIdle(rec, player, f, 0, 1, 1 / hz);
        }
        assert.deepEqual(plays, ['walk-down'], `plays: ${plays.join()}`);
    });
}
