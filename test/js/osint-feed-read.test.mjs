// The OSINT browser's shown read: a feed post at least half in view for 1500 ms, without a break, counts as
// read (the server then holds se_feed_read_<fact>). This is the pure dwell tracker and the block filter.
// Run with: node test/js/osint-feed-read.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const model = await import(pathToFileURL(join(here, '../../public/break_escape/js/minigames/osint-browser/osint-model.js')).href);
const { createFeedReadTracker, feedPostInView, feedFactOf, feedFactRead, FEED_READ_DWELL_MS } = model;

function rig(extra = {}) {
    const clock = { t: 0 };
    const reads = [];
    const tracker = createFeedReadTracker({ now: () => clock.t, onRead: (f) => reads.push(f), ...extra });
    return { clock, reads, tracker };
}

test('the dwell is 1500 ms', () => assert.equal(FEED_READ_DWELL_MS, 1500));

test('in view for under 1500 ms: no write', () => {
    const { clock, reads, tracker } = rig();
    tracker.visible('dana_town', true);
    clock.t = 1499;
    tracker.tick();
    assert.deepEqual(reads, []);
});

test('in view for 1500 ms or more: exactly one write', () => {
    const { clock, reads, tracker } = rig();
    tracker.visible('dana_town', true);
    clock.t = 1500;
    tracker.tick();
    clock.t = 5000;
    tracker.tick();
    tracker.visible('dana_town', true);
    tracker.tick();
    assert.deepEqual(reads, ['dana_town']);
});

test('out of view before the dwell is up: the clock restarts', () => {
    const { clock, reads, tracker } = rig();
    tracker.visible('f', true);
    clock.t = 1000;
    tracker.visible('f', false);
    clock.t = 1200;
    tracker.visible('f', true);
    clock.t = 2400; // 1200 ms since it came back
    tracker.tick();
    assert.deepEqual(reads, []);
    clock.t = 2700;
    tracker.tick();
    assert.deepEqual(reads, ['f']);
});

test('a hidden document (or another minigame on top) is a break, not time served', () => {
    const { clock, reads, tracker } = rig();
    tracker.visible('f', true);
    clock.t = 1000;
    tracker.tick(false);
    clock.t = 2600; // would have been enough had the clock kept running
    tracker.tick(true);
    assert.deepEqual(reads, []);
    tracker.visible('f', true);
    clock.t = 4100;
    tracker.tick(true);
    assert.deepEqual(reads, ['f']);
});

test('hide, show, read without scrolling: no second visible() call, still one write', () => {
    const { clock, reads, tracker } = rig();
    tracker.visible('f', true);
    clock.t = 1000;
    tracker.tick(false);
    clock.t = 2600;
    tracker.tick(true); // active again: the post is still in view, timing restarts here
    assert.deepEqual(reads, []);
    clock.t = 4099;
    tracker.tick(true);
    assert.deepEqual(reads, []);
    clock.t = 4100;
    tracker.tick(true);
    assert.deepEqual(reads, ['f']);
    clock.t = 9000;
    tracker.tick(true);
    assert.deepEqual(reads, ['f'], 'one write only');
});

test('a post scrolled out while inactive is not revived by the next active tick', () => {
    const { clock, reads, tracker } = rig();
    tracker.visible('f', true);
    tracker.tick(false);
    tracker.visible('f', false);
    clock.t = 5000;
    tracker.tick(true);
    clock.t = 9000;
    tracker.tick(true);
    assert.deepEqual(reads, []);
});

test('reset (a re-render) forgets what was in view until the observer reports again', () => {
    const { clock, reads, tracker } = rig();
    tracker.visible('f', true);
    tracker.reset();
    clock.t = 5000;
    tracker.tick(true);
    clock.t = 9000;
    tracker.tick(true);
    assert.deepEqual(reads, []);
});

test('a fact already tapped or read: no write', () => {
    const { clock, reads, tracker } = rig({ isRead: (f) => f === 'tapped' });
    tracker.visible('tapped', true);
    clock.t = 3000;
    tracker.tick();
    assert.deepEqual(reads, []);
    assert.equal(feedFactRead({ se_intel_x: true }, 'x'), true);
    assert.equal(feedFactRead({ se_feed_read_x: true }, 'x'), true);
    assert.equal(feedFactRead({}, 'x'), false);
});

test('reset (a re-render) restarts every clock', () => {
    const { clock, reads, tracker } = rig();
    tracker.visible('f', true);
    clock.t = 1400;
    tracker.reset();
    clock.t = 2000;
    tracker.tick();
    assert.deepEqual(reads, []);
});

test('only feed blocks with a fact are tracked, and the se_intel_ prefix is dropped', () => {
    assert.equal(feedFactOf({ kind: 'post', fact: 'dana_town', fromFeed: true }), 'dana_town');
    assert.equal(feedFactOf({ kind: 'post', fact: 'se_intel_dana_town', fromFeed: true }), 'dana_town');
    assert.equal(feedFactOf({ kind: 'post', fact: 'dana_town' }), null, 'an authored post is not a feed post');
    assert.equal(feedFactOf({ kind: 'post', fromFeed: true }), null, 'a reply or a post with no fact');
    assert.equal(feedFactOf(null), null);
    const { clock, reads, tracker } = rig();
    tracker.visible(undefined, true);
    tracker.visible('', true);
    clock.t = 5000;
    tracker.tick();
    assert.deepEqual(reads, []);
});

test('in view: half of the post, or half of the scroll area (a post taller than twice the area)', () => {
    const e = (isIntersecting, intersectionRatio, seen, area) => ({ isIntersecting, intersectionRatio, intersectionRect: { height: seen }, rootBounds: { height: area } });
    assert.equal(feedPostInView(e(true, 0.5, 50, 400)), true, 'half of a short post');
    assert.equal(feedPostInView(e(true, 0.49, 49, 400)), false, 'just under half of a short post');
    assert.equal(feedPostInView(e(true, 0.3, 200, 400)), true, 'tall post: 30% of itself, half of the area');
    assert.equal(feedPostInView(e(true, 0.3, 199, 400)), false, 'tall post: just under half of the area');
    assert.equal(feedPostInView(e(false, 0, 0, 400)), false);
    assert.equal(feedPostInView({ isIntersecting: true, intersectionRatio: 0.3 }), false, 'no rects: ratio only');
    assert.equal(feedPostInView(null), false);
});

test('a clue withdrawn before its post is read: withdrawn; read first, or never withdrawn, it is not', () => {
    const { feedFactWithdrawn } = model;
    assert.equal(feedFactWithdrawn({ deduction_faded_x: true }, 'x'), true);
    assert.equal(feedFactWithdrawn({ deduction_faded_x: true, se_feed_read_x: true }, 'x'), false);
    assert.equal(feedFactWithdrawn({ deduction_faded_x: true, se_intel_x: true }, 'x'), false);
    assert.equal(feedFactWithdrawn({ deduction_faded_y: true }, 'x'), false);
    assert.equal(feedFactWithdrawn({ deduction_faded_null: true }, null), false);
    assert.equal(feedFactWithdrawn(undefined, 'x'), false);
});
