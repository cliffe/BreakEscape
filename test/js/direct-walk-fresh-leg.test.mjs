// Far-tap `replanned` carry-over (EH1): the line-of-sight shortcut after a stall replan starts a fresh
// straight leg. It used to inherit replanned:true, so the next contact on that leg returned 'stop' and
// ended the walk silently. A fresh leg now gets its own replan, capped per tap; the tap watchers explain a final stop.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { directWalkStall, directWalkNextLeg, directWalkForMove, shortcutLosOpts, DIRECT_WALK_MAX_REPLANS, DIRECT_WALK_STALL_MS }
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

test('a fresh tap resets the count to 0; a replan carries it', () => {
    const spent = { armed: true, hist: [], replanned: true, replans: 2 };
    const fresh = directWalkForMove(spent, false);
    assert.equal(fresh.replans, 0);
    assert.equal(fresh.replanned, false);
    assert.equal(fresh.armed, false);
    const carried = directWalkForMove(spent, true);
    assert.equal(carried.replans, 2);
    assert.equal(carried.replanned, true);
    assert.equal(directWalkForMove(undefined, true).replans, 0);
});

test('the real chain: stall, rebuild through directWalkForMove, shortcut leg, stall ... ends at the cap, count never lost', () => {
    let st = directWalkForMove(null, false);
    st.armed = true;
    const clock = { now: 1000, dist: 300 };
    let replans = 0, stopped = false;
    for (let i = 0; i < 20 && !stopped; i++) {
        const v = stallUntilVerdict(st, clock);
        if (v === 'replan') {
            replans++;
            assert.equal(st.replans, replans, 'the stall raised the count on the live object');
            st = directWalkForMove(st, true);          // movePlayerToPoint({ replan: true })
            assert.equal(st.replans, replans, 'the rebuild carries it');
            st = directWalkNextLeg(st);                // the LOS shortcut leg
        } else { assert.equal(v, 'stop'); stopped = true; }
        clock.dist -= 10;
    }
    assert.equal(stopped, true);
    assert.equal(replans, DIRECT_WALK_MAX_REPLANS);
});

test('after a replan the shortcut avoids NPC bodies; the first leg keeps the walk options', () => {
    assert.equal(shortcutLosOpts({ replans: 0 }, null), null);
    assert.deepEqual(shortcutLosOpts({ replans: 0 }, { avoidNpcs: true }), { avoidNpcs: true });
    assert.deepEqual(shortcutLosOpts({ replans: 1 }, null), { avoidNpcs: true });
    assert.deepEqual(shortcutLosOpts({ replans: 2 }, { avoidNpcs: true }), { avoidNpcs: true });
    assert.equal(shortcutLosOpts(undefined, null), null);
});

test('player.js wiring: helpers are used, and the engine adds no toast of its own', () => {
    const src = readFileSync(join(js, 'core/player.js'), 'utf8');
    assert.match(src, /directWalk = directWalkForMove\(directWalk, replan\);/);
    assert.match(src, /directWalk = directWalkNextLeg\(directWalk\);/);
    assert.match(src, /shortcutLosOpts\(directWalk, playerLosOpts\)/);
    assert.doesNotMatch(src, /replanned: directWalk\.replanned/);
    assert.doesNotMatch(src, /stalledStop/);
    assert.doesNotMatch(src, /Can't reach it from here/);
});

test('the silent fallbacks arm the stall watch and a replan smooths with NPC-aware line of sight', () => {
    const src = readFileSync(join(js, 'core/player.js'), 'utf8');
    // path2 empty, snapped-dest and grid-not-ready: three fallbacks that start a direct move
    // Each fallback pinned at its own site: the target it walks at, then the armed leg
    assert.match(src, /targetPoint = reachable;\s*isMoving = true;\s*directWalk = directWalkNextLeg\(directWalk\);/, 'path2 empty');
    assert.match(src, /targetPoint = snappedDest;\s*isMoving = true;\s*directWalk = directWalkNextLeg\(directWalk\);/, 'snapped destination');
    assert.match(src, /targetPoint = \{ x, y \};\s*isMoving = true;\s*directWalk = directWalkNextLeg\(directWalk\);/, 'grid not ready');
    assert.match(src, /shortcutLosOpts\(directWalk, playerLosOpts\)[\s\S]{0,900}directWalk = directWalkNextLeg\(directWalk\);/, 'LOS shortcut leg');
    assert.match(src, /playerLosOpts = \(opts\?\.avoidNpcs \|\| replan\) \? \{ avoidNpcs: true \} : null;/);
});

test('fallback legs stay bounded by the cap: a replan whose fallback arms a leg ends in a stop', () => {
    let st = directWalkForMove(null, false);
    st.armed = true;
    const clock = { now: 1000, dist: 300 };
    let replans = 0, stopped = false;
    for (let i = 0; i < 20 && !stopped; i++) {
        const v = stallUntilVerdict(st, clock);
        if (v === 'replan') { replans++; st = directWalkNextLeg(directWalkForMove(st, true)); } else { stopped = true; }
        clock.dist -= 5;
    }
    assert.equal(stopped, true);
    assert.equal(replans, DIRECT_WALK_MAX_REPLANS);
});
