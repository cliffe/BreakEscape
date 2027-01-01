// Own rooms, live check 6 failures: a guest on a private-room trip blocked by the player. Simulated over time
// with a walker that moves the guest along an L-shaped route (x first, as a grid path may), with the player
// standing still, stepping aside, or walking up. The rule (npc-own-rooms.js _tickWalk): never still over 4 s
// for this, never heading within 24 px of the player, never stopped in the doorway; a Knock during a step
// out joins it; call_out_answered only once they step out; nothing else in the game moves by it.
// Run with: node test/js/npc-own-rooms-blocked.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { OwnRooms, OWN_ROOM_TICK_MS, OWN_ROOM_CALL_DELAY_MS } from '../../public/break_escape/js/systems/npc-own-rooms.js';

const SPEED = 64;   // px/s, the walker
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Ben's corner of test_own_rooms: door (48,32) in the north wall, doorstep 44 px below, hall x 32-288, y 64 up.
function world({ floor = c => c.x >= 32 && c.x <= 288 && c.y >= 64 && c.y <= 320 } = {}) {
    const g = { key: 'k1', open: false, cx: 48, cy: 32, direction: 'north', securedRoom: 'bedroom',
        cfg: { ownRoom: true, openFor: ['ben'], serves: [{ officeType: 'bed' }], knock: { label: 'Knock' } } };
    const sp = { x: 48, y: 76, alpha: 1, visible: true, body: { enable: true },
        setPosition(x, y) { this.x = x; this.y = y; }, setAlpha(a) { this.alpha = a; }, setVisible(v) { this.visible = v; } };
    const w = { nowMs: 100000, clockMs: 0, events: [], notices: [], visits: [], drops: 0, shut: 0, g, sp,
        player: { x: 250, y: 300 }, route: null, other: [], tweens: [] };
    w.env = {
        now: () => w.nowMs, clock: () => w.clockMs,
        doorGates: () => ({ groupAtPosition: () => g, open: gg => { gg.open = true; return true; } }),
        rooms: () => ({}), sprite: id => (id === 'ben' ? sp : null), player: () => w.player,
        isKO: () => false, isHostile: () => false, inChat: () => false, minigameOpen: () => false,
        hiddenByMapping: () => false, storyHeld: () => false,
        unseat: () => {}, face: () => {}, holdOpen: () => {}, openSettledAt: () => 0,
        shutBehind: gg => { gg.open = false; w.shut++; },
        placeBody: (s, x, y) => { s.setPosition(x, y); s.body.enable = true; },
        tween: (s, props, ms, done) => { w.tweens.push(props); Object.assign(s, props); done(); },
        stopTween: () => {}, stopWalk: () => { w.route = null; },
        jobNeed: () => 'rest', needLevels: () => ({ rest: 20 }), urgentAt: () => 40, setNeeds: () => {},
        emit: (name, data) => w.events.push([name, data, w.nowMs]),
        notice: text => w.notices.push([text, w.nowMs]),
        otherNpcPositions: () => w.other,
        cellAt: (x, y) => ({ x: Math.round(x), y: Math.round(y) }),
        onFloor: (gg, c) => floor(c),
        callVisit: (id, at) => { w.visits.push(at.cell); w.route = { ...at.cell }; return true; },
        dropVisit: () => { w.drops++; w.route = null; },
        holdNeeds: () => {}, shutOut: () => {}, endMinigame: () => {}
    };
    w.sys = new OwnRooms(w.env);
    w.door = { roomId: 'bedroom', fromRoom: 'hall', x: 48, y: 28 };
    w.enter = () => { g.open = true; w.sys.enterFor(w.door, 'ben'); g.open = false; };
    w.out = () => w.sys.records.has('ben') === false && sp.visible !== false;
    // One tick: the player's walk, the guest's walk (x first, then y), then the system.
    w.track = { stillFrom: null, longestStill: 0, closeMove: [], doorStill: 0 };
    w.tick = (playerStep = null) => {
        w.nowMs += OWN_ROOM_TICK_MS; w.clockMs += OWN_ROOM_TICK_MS;
        if (playerStep) playerStep(w);
        const before = { x: sp.x, y: sp.y };
        if (w.route && w.out()) {
            let left = SPEED * OWN_ROOM_TICK_MS / 1000;
            for (const k of ['x', 'y']) {
                const d = w.route[k] - sp[k], s = Math.sign(d) * Math.min(Math.abs(d), left);
                sp[k] += s; left -= Math.abs(s);
            }
        }
        const moved = dist(before, sp) > 0.01;
        if (moved && dist(sp, w.player) < 24 && dist(sp, w.player) < dist(before, w.player)) w.track.closeMove.push({ ...sp });
        w.sys.tick();
        const onTrip = w.sys.walking.has('ben') && w.out();
        if (onTrip && !moved) {
            w.track.stillFrom ??= w.nowMs - OWN_ROOM_TICK_MS;
            w.track.longestStill = Math.max(w.track.longestStill, w.nowMs - w.track.stillFrom);
            if (dist(sp, g) < 24) w.track.doorStill += OWN_ROOM_TICK_MS;
        } else w.track.stillFrom = null;
    };
    w.run = (ms, playerStep) => { for (let t = 0; t < ms; t += OWN_ROOM_TICK_MS) w.tick(playerStep); };
    return w;
}

// Knocked for, player well off: out and walking to their spot; then `place` puts the player in the way.
function outAndWalking(place) {
    const w = world();
    w.enter();
    w.sys.callOut('ben', { source: 'knock' });
    w.run(OWN_ROOM_CALL_DELAY_MS);
    assert.equal(w.out(), true, 'out');
    assert.equal(w.sys.walking.has('ben'), true, 'on the way to a spot');
    w.sys.passing.clear();   // the way-out pass is over (npc-own-rooms-exit-rule): they block again
    place(w);
    w.sys.tick();   // the player arrives between the system's ticks: it sees them before the next step
    return w;
}

const inFront = w => {   // right in front, 20 px, between them and their spot (Ben 3/3)
    const s = w.visits.at(-1), d = dist(w.sp, s);
    w.player = { x: w.sp.x + (s.x - w.sp.x) / d * 20, y: w.sp.y + (s.y - w.sp.y) / d * 20 };
};

function assertRule(w, label) {
    assert.ok(w.track.longestStill <= 4000, `${label}: still ${w.track.longestStill} ms on the trip`);
    assert.deepEqual(w.track.closeMove, [], `${label}: walked within 24 px of the player`);
    assert.ok(w.track.doorStill <= OWN_ROOM_TICK_MS, `${label}: stood in the doorway ${w.track.doorStill} ms`);
}

test('player standing right in front, still for 45 s: round, aside or back in; never frozen, never through them', () => {
    const w = outAndWalking(inFront);
    w.run(45000);
    assertRule(w, 'still');
    assert.ok(!w.sys.walking.has('ben') || dist(w.sp, w.player) >= 40, 'not left face to face');
    assert.ok(w.events.filter(e => e[0] === 'own_room_blocked:ben').length <= 1, 'at most one line');
});

test('player in front, then steps aside after 1 s: on to the same spot', () => {
    const w = outAndWalking(inFront);
    const spot = { ...w.visits.at(-1) };
    w.run(1000);
    w.player = { x: 250, y: 300 };
    w.run(6000);
    assertRule(w, 'aside');
    assert.ok(dist(w.sp, spot) <= 16, `reached ${JSON.stringify(spot)}: at ${w.sp.x},${w.sp.y}`);
    assert.equal(w.events.filter(e => e[0] === 'own_room_blocked:ben').length, 0, 'no line for a short stop');
});

test('player walks towards them and stops face to face: they get out of the way', () => {
    const w = outAndWalking(x => { x.player = { x: 200, y: 200 }; });
    const walkUp = x => {
        const d = dist(x.player, x.sp);
        if (d > 20) { const s = Math.min(8, d - 20); x.player = { x: x.player.x + (x.sp.x - x.player.x) / d * s, y: x.player.y + (x.sp.y - x.player.y) / d * s }; }
    };
    w.run(20000, walkUp);
    assert.ok(w.track.longestStill <= 4000, `still ${w.track.longestStill} ms`);
    assert.deepEqual(w.track.closeMove, []);
});

test('blocked by their door with no way round and no step aside: back inside, door shut, trip put off', () => {
    const w = outAndWalking(inFront);
    w.sys.env.reachable = () => false;   // walls everywhere else: nowhere to go round or step to
    const shutBefore = w.shut;
    w.run(4000);
    assert.equal(w.sys.isOffstage('ben'), true, 'back inside');
    assert.ok(w.shut > shutBefore, 'door shut behind them');
    assert.equal(w.sys.walking.has('ben'), false);
    w.player = { x: 250, y: 300 };
    w.run(10000);
    assert.equal(w.sys.isOffstage('ben'), true, 'trip put off for a while');
    assertRule(w, 'door');
});

test('Knock pressed as they step out by themselves: joins that trip, no second one, no walk through the player', () => {
    const w = world();
    w.enter();
    let knocked = null;
    w.sys.env.tween = (s, props, ms, done) => {
        if (w.sys.records.get('ben')?.phase === 'exiting' && knocked === null) knocked = w.sys.callOut('ben', { source: 'knock' });
        Object.assign(s, props); done();
    };
    w.player = { x: 250, y: 300 };
    w.run(60000);   // stay over: out by themselves
    assert.equal(w.out(), true);
    assert.deepEqual(knocked, { answered: false, reason: 'leaving' });
    assert.equal(w.sys.walking.has('ben'), false, 'no second trip');
    assert.equal(w.visits.length, 0);
    assert.equal(w.events.filter(e => e[0] === 'call_out_no_answer:ben').length, 0);
});

test('"coming out" (call_out_answered) only once they step out, after any "Step back"', () => {
    const w = world();
    w.enter();
    w.player = { x: 48, y: 90 };
    w.sys.callOut('ben', { source: 'knock' });
    w.run(6000);
    assert.equal(w.out(), false);
    assert.ok(w.notices.some(n => n[0] === 'Step back from the door.'));
    assert.equal(w.events.filter(e => e[0] === 'call_out_answered:ben').length, 0, 'not while they cannot come out');
    w.player = { x: 250, y: 300 };
    w.run(1000);
    assert.equal(w.out(), true);
    const answered = w.events.filter(e => e[0] === 'call_out_answered:ben');
    assert.equal(answered.length, 1);
    assert.ok(answered[0][2] > w.notices.find(n => n[0] === 'Step back from the door.')[1]);
});

test('only private-room trips: a guest out by themselves and an NPC never inside are never moved or stopped by it', () => {
    const w = world();
    w.enter();
    w.player = { x: 250, y: 300 };
    w.run(60000);   // out by themselves, not called
    assert.equal(w.out(), true);
    w.player = { x: 48, y: 96 };   // right in front
    const calls = w.visits.length, drops = w.drops;
    w.run(10000);
    assert.equal(w.visits.length, calls);
    assert.equal(w.drops, drops);
    assert.equal(w.sys.walking.size, 0);
    assert.equal(w.sys.isOffstage('ben'), false);
    assert.equal(w.events.filter(e => e[0].startsWith('own_room_blocked')).length, 0);
});
