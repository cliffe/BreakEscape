// The player's seat mount and step off judge progress over a window of frames against the distance
// a free walk would cover, not a flat 0.25 px a frame. Pure helper; no browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
const { playerWalkStalled } = await import('../../public/break_escape/js/systems/seating.js');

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
