// Far-tap `replanned` carry-over (EH1): the line-of-sight shortcut after a stall replan starts a fresh
// straight leg. It used to inherit replanned:true, so the next contact on that leg returned 'stop' and
// ended the walk silently. A fresh leg now gets its own replan, capped per tap, and a final stop says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { directWalkStall, directWalkNextLeg, DIRECT_WALK_MAX_REPLANS, DIRECT_WALK_STALL_MS }
    from '../../public/break_escape/js/systems/path-doorways.js';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');

/** Hold the feet blocked with no ground gained until a verdict other than 'wait' comes back. */
function stallUntilVerdict(st, clock) {
    for (let i = 0; i < 100; i++) {
        clock.now += 20;
        const v = directWalkStall(st, { blocked: true, dist: clock.dist, now: clock.now });
        if (v !== 'wait') return v;
    }
    return 'wait';
}

test('first stall replans and counts it', () => {
    const st = { armed: true, hist: [], replanned: false };
    assert.equal(stallUntilVerdict(st, { now: 1000, dist: 200 }), 'replan');
    assert.equal(st.replanned, true);
    assert.equal(st.replans, 1);
});

test('a fresh leg after a replan is not replanned yet: its first contact waits, then replans, not stops', () => {
    const first = { armed: true, hist: [], replanned: false };
    const clock = { now: 1000, dist: 200 };
    assert.equal(stallUntilVerdict(first, clock), 'replan');
    const leg = directWalkNextLeg(first);
    assert.equal(leg.replanned, false, 'replanned does not carry into the new leg');
    assert.equal(leg.armed, true);
    assert.deepEqual(leg.hist, []);
    clock.dist = 120;   // the new leg starts elsewhere
    clock.now += 500;
    const v = directWalkStall(leg, { blocked: true, dist: clock.dist, now: clock.now });
    assert.equal(v, 'wait', 'first contact on the new leg waits');
    assert.equal(stallUntilVerdict(leg, clock), 'replan', 'and a real stall replans again');
});

test('repeated stalls stay bounded: after the cap a fresh leg is replanned already, so a contact stops', () => {
    let st = { armed: true, hist: [], replanned: false };
    const clock = { now: 1000, dist: 300 };
    let replans = 0, stopped = false;
    for (let leg = 0; leg < 20 && !stopped; leg++) {
        const v = stallUntilVerdict(st, clock);
        if (v === 'replan') { replans++; st = directWalkNextLeg(st); }
        else {
            assert.equal(v, 'stop');
            stopped = true;
        }
        clock.dist -= 10;
    }
    assert.equal(stopped, true, 'the walk ends');
    assert.equal(replans, DIRECT_WALK_MAX_REPLANS, 'no more than the cap of replans in one tap');
});

test('a free walk never touches the count, and a hitch with free motion afterwards is ok', () => {
    const st = directWalkNextLeg({ replans: 0 });
    let now = 1000, dist = 400;
    for (let i = 0; i < 30; i++) {
        now += 16; dist -= 2.4;
        assert.equal(directWalkStall(st, { blocked: false, dist, now }), 'ok');
    }
    now += 400; dist -= 60;   // a 400 ms frame hitch, then free motion
    assert.equal(directWalkStall(st, { blocked: false, dist, now }), 'ok');
    assert.equal(st.replans || 0, 0);
    assert.ok(DIRECT_WALK_STALL_MS > 0);
});

test('player.js wiring: the shortcut uses directWalkNextLeg, replans carry through a replan call, a final stop toasts', () => {
    const src = readFileSync(join(js, 'core/player.js'), 'utf8');
    assert.match(src, /directWalk = directWalkNextLeg\(directWalk\);/);
    assert.doesNotMatch(src, /replanned: directWalk\.replanned/);
    assert.match(src, /replanned: replan, replans: replan \? \(directWalk\.replans \|\| 0\) : 0/);
    assert.match(src, /stalledStop = verdict === 'stop'/);
    const stopBlock = src.indexOf('if (stalledStop) {');
    const silentStop = src.indexOf('if (!playerFollowingPath && !holdWalkActive && player.body.blocked.none === false)');
    assert.ok(silentStop > 0 && stopBlock > silentStop, 'the toast is inside the contact stop');
    assert.match(src.slice(stopBlock, stopBlock + 300), /Can't reach it from here\./);
    // the tap watcher's own toast reads the same, and the notification layer shows one copy
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /"Can't reach it from here\."/);
});
