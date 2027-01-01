// Own rooms, live check 7: ONE rule for every way out (npc-own-rooms.js _landing, _exit, passesPlayer).
// Body centres sit below the sprite position, as in the game (the player's by 31 px, the guest's by 27), and
// every distance here is between body centres. A stepped loop: 50 ms steps for the fade tween, the walk and a
// stand-in for the physics push; the system's own tick every 250 ms. A walk is stopped by the player ahead
// unless the guest passes through them, as npc-behavior's blockers do.
// Run with: node test/js/npc-own-rooms-exit-rule.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    OwnRooms, installOwnRooms, OWN_ROOM_PASS_WALK_PX, OWN_ROOM_TICK_MS, OWN_ROOM_FADE_MS, OWN_ROOM_CALL_DELAY_MS, OWN_ROOM_LAND_CLEAR_PX,
    OWN_ROOM_PASS_APART_PX, OWN_ROOM_PASS_MAX_MS, OWN_ROOM_CALLED_WAIT_MS, OWN_ROOM_SELF_WAIT_MS, OWN_ROOM_DOORWAY_PX
} from '../../public/break_escape/js/systems/npc-own-rooms.js';

const STEP_MS = 50;
const SPEED = 64;          // px/s, the guest's walk
const GUEST_OFF = 27;      // guest body centre below the sprite
const PLAYER_OFF = 31;     // player body centre below the sprite
const DOOR = { x: 160, y: 32 };
const STEP = { x: 160, y: 76 };   // the doorstep (body centre)
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function makePlayer(bx, by) {
    const p = { x: bx, y: by - PLAYER_OFF };
    p.body = { get center() { return { x: p.x, y: p.y + PLAYER_OFF }; } };
    return p;
}

// A door in the north wall of a hall x 32-288, y 64-320; the guest's needs walk goes to (220, 220).
function world({ floor = c => c.x >= 32 && c.x <= 288 && c.y >= 64 && c.y <= 320 } = {}) {
    const g = { key: 'k1', open: false, cx: DOOR.x, cy: DOOR.y, direction: 'north', securedRoom: 'bedroom',
        cfg: { ownRoom: true, openFor: ['ben'], serves: [{ officeType: 'bed' }] } };
    const sp = { x: STEP.x, y: STEP.y - GUEST_OFF, alpha: 1, visible: true,
        setPosition(x, y) { this.x = x; this.y = y; }, setAlpha(a) { this.alpha = a; }, setVisible(v) { this.visible = v; } };
    sp.body = { enable: true, get center() { return { x: sp.x, y: sp.y + GUEST_OFF }; } };
    const w = { nowMs: 100000, clockMs: 0, events: [], notices: [], g, sp, player: makePlayer(220, 300),
        route: null, needsAt: null, tweens: [], ko: false, chat: false, gone: false, pushes: [], fadeEndAt: null,
        exitAt: null, land: null, dest: { x: 220, y: 220 }, movedAt: null, arrivedAt: null };
    w.env = {
        now: () => w.nowMs, clock: () => w.clockMs,
        doorGates: () => ({ groupAtPosition: () => g, open: gg => { gg.open = true; return true; } }),
        rooms: () => ({}), sprite: id => (id === 'ben' && !w.gone ? sp : null), player: () => w.player,
        isKO: () => w.ko, isHostile: () => false, inChat: () => w.chat, minigameOpen: () => false,
        hiddenByMapping: () => false, storyHeld: () => false,
        unseat: () => {}, face: () => {}, holdOpen: () => {}, openSettledAt: () => 0,
        shutBehind: gg => { gg.open = false; },
        placeBody: (s, x, y) => { s.x = x; s.y = y - GUEST_OFF; s.body.enable = true; },
        tween: (s, props, ms, done, delay = 0) => {
            w.tweens.push({ s, props, ms, done, delay, t: 0, from: null });
            if (props.alpha === 1 && w.sys.records.get('ben')?.phase === 'exiting') {
                w.exitAt = w.nowMs;
                w.land = w.sys.records.get('ben').land;
            }
        },
        stopTween: s => { w.tweens = w.tweens.filter(t => t.s !== s); },
        stopWalk: () => { w.route = null; },
        jobNeed: () => 'rest', needLevels: () => ({ rest: 20 }), urgentAt: () => 40, setNeeds: () => {},
        emit: (name, data) => {
            w.events.push([name, data, w.nowMs]);
            if (name === 'npc_left_own_room:ben') { w.fadeEndAt = w.nowMs; w.needsAt = w.nowMs + OWN_ROOM_TICK_MS; }
        },
        notice: text => w.notices.push([text, w.nowMs]),
        otherNpcPositions: () => [],
        cellAt: (x, y) => ({ x: Math.round(x), y: Math.round(y) }),
        onFloor: (gg, c) => floor(c),
        callVisit: (id, at) => { w.route = { ...at.cell }; w.needsAt = null; return true; },
        dropVisit: () => { w.route = null; },
        holdNeeds: () => {}, shutOut: () => {}, endMinigame: () => {}
    };
    w.sys = new OwnRooms(w.env);
    w.centre = () => sp.body.center;
    w.out = () => !w.sys.records.has('ben') && sp.visible !== false && sp.body.enable;
    w.step = (playerStep = null) => {
        w.nowMs += STEP_MS; w.clockMs += STEP_MS;
        if (playerStep) playerStep(w);
        for (const tw of [...w.tweens]) {
            tw.t += STEP_MS;
            if (tw.t < tw.delay) continue;
            tw.from ??= Object.fromEntries(Object.keys(tw.props).map(k => [k, tw.s[k]]));
            const f = Math.min(1, (tw.t - tw.delay) / tw.ms);
            for (const k of Object.keys(tw.props)) tw.s[k] = tw.from[k] + (tw.props[k] - tw.from[k]) * f;
            if (f >= 1) { w.tweens.splice(w.tweens.indexOf(tw), 1); tw.done(); }
        }
        // the needs system, a tick after they are out: their walk on (a called guest's own walk comes first)
        if (w.needsAt !== null && w.nowMs >= w.needsAt && !w.route && w.out()) { w.route = { ...w.dest }; w.needsAt = null; }
        if (w.route && w.out()) {
            const c = w.centre(), p = w.player.body.center;
            const ahead = (w.route.x - c.x) * (p.x - c.x) + (w.route.y - c.y) * (p.y - c.y) > 0;
            const blocked = !w.sys.passesPlayer('ben') && ahead && dist(c, p) < 42;
            if (!blocked) {
                const d = dist(c, w.route), s = Math.min(d, SPEED * STEP_MS / 1000);
                if (d > 0.01) {
                    sp.x += (w.route.x - c.x) / d * s; sp.y += (w.route.y - c.y) / d * s;
                    w.movedAt ??= w.nowMs;
                }
                // as npc-behavior's npc_arrived does in the game
                if (d <= 0.5) { w.route = null; w.arrivedAt = w.nowMs; w.sys.onArrived('ben'); }
            }
        }
        // the physics: two bodies this close are pushed apart unless the guest passes through the player
        if (sp.visible !== false && sp.body.enable && dist(w.centre(), w.player.body.center) < 24
            && !w.sys.passesPlayer('ben')) w.pushes.push(w.nowMs);
        if (w.nowMs % OWN_ROOM_TICK_MS === 0) w.sys.tick();
    };
    w.run = (ms, playerStep) => { for (let t = 0; t < ms; t += STEP_MS) w.step(playerStep); };
    w.enter = () => {
        g.open = true;
        w.sys.enterFor({ roomId: 'bedroom', fromRoom: 'hall', x: DOOR.x, y: DOOR.y }, 'ben');
        w.run(1000);
        assert.equal(w.sys.isOffstage('ben'), true, 'inside');
        assert.equal(g.open, false);
    };
    // Inside, then the stay ends (`called` false) or they are called; the player put at `at` (a body centre)
    w.exit = (at, called) => {
        w.enter();
        w.player = makePlayer(at.x, at.y);
        if (called) w.sys.callOut('ben');
        else w.clockMs += 31000;
    };
    return w;
}

const PLACES = [];
for (const d of [0, 10, 20, 31, 39, 41]) {
    for (const [side, ux, uy] of [['in front', 0, 1], ['left', -1, 0], ['right', 1, 0]]) {
        PLACES.push({ name: `${d} px ${side}`, d, at: { x: STEP.x + ux * d, y: STEP.y + uy * d } });
    }
}

for (const called of [false, true]) {
    for (const { name, d, at } of PLACES) {
        test(`${called ? 'called' : 'by themselves'}, player's body ${name} of the doorstep: out clear of them, walking within 0.5 s, nobody pushed`, () => {
            const w = world();
            w.exit(at, called);
            const doorStill = [];
            w.run(called ? OWN_ROOM_CALL_DELAY_MS + 4000 : 4000, ww => {
                if (ww.out() && ww.fadeEndAt !== null && ww.nowMs - ww.fadeEndAt > 500 && dist(ww.centre(), DOOR) <= dist(STEP, DOOR) + 4) {
                    doorStill.push(ww.nowMs);
                }
            });
            assert.ok(w.exitAt !== null, 'came out');
            assert.ok(dist(w.land, w.player.body.center) >= OWN_ROOM_LAND_CLEAR_PX, `landing ${JSON.stringify(w.land)}`);
            if (d >= OWN_ROOM_LAND_CLEAR_PX) assert.deepEqual(w.land, STEP, 'the doorstep');
            assert.ok(dist(w.land, DOOR) >= dist(STEP, DOOR) - 1, 'not in the doorway');
            assert.ok(w.fadeEndAt - w.exitAt <= OWN_ROOM_FADE_MS + STEP_MS, 'the fade');
            assert.deepEqual(w.pushes, [], 'nobody pushed');
            assert.ok(w.movedAt !== null && w.movedAt - w.fadeEndAt <= 500, `walking (${w.movedAt - w.fadeEndAt} ms)`);
            assert.ok(w.arrivedAt !== null, `reached their next place (at ${JSON.stringify(w.centre())})`);
            assert.deepEqual(doorStill, [], 'not standing on the doorstep');
            assert.equal(w.sys.passesPlayer('ben'), false, 'collision back');
            assert.equal(w.sys.passing.size, 0);
            assert.ok(!w.notices.some(([t]) => t === 'No answer.'));
        });
    }
}

test('the walk starts within half a second of the fade ending', () => {
    for (const called of [false, true]) {
        const w = world();
        w.exit({ x: STEP.x, y: STEP.y + 10 }, called);
        let movedAt = null, last = null;
        w.run(called ? OWN_ROOM_CALL_DELAY_MS + 3000 : 3000, ww => {
            if (ww.fadeEndAt === null) return;
            const c = ww.centre();
            if (last && movedAt === null && dist(c, last) > 0.5) movedAt = ww.nowMs;
            last = { ...c };
        });
        assert.ok(movedAt !== null && movedAt - w.fadeEndAt <= 500, `${called ? 'called' : 'by themselves'}: moved ${movedAt - w.fadeEndAt} ms after`);
    }
});

test('the sprite offset: a player whose SPRITE is on the doorstep stands 31 px off it, and the way in reads the body too', () => {
    const w = world();
    w.exit({ x: STEP.x, y: STEP.y + PLAYER_OFF }, false);   // sprite exactly on the doorstep's body centre
    w.run(1000);
    assert.notDeepEqual(w.land, STEP, '31 px: beside the door');
    const v = world();
    v.exit({ x: STEP.x, y: STEP.y + 41 }, false);           // sprite 10 px off the doorstep
    v.run(1000);
    assert.deepEqual(v.land, STEP, '41 px: the doorstep');
    // The way in is held only for the player's body in the doorway
    const u = world();
    u.player = makePlayer(DOOR.x, DOOR.y + OWN_ROOM_DOORWAY_PX + 8);   // sprite 23 px off the door, body 56 px
    u.enter();
    const x = world();
    x.player = makePlayer(DOOR.x, DOOR.y + OWN_ROOM_DOORWAY_PX - 8);   // body in the doorway
    x.g.open = true;
    const h = x.sys.enterFor({ roomId: 'bedroom', fromRoom: 'hall', x: DOOR.x, y: DOOR.y }, 'ben');
    assert.equal(h.why, 'blocked');
    assert.equal(x.sp.visible, true);
});

test('the player walks onto the landing during the fade: they pass through each other, then collision is back', () => {
    const w = world();
    w.exit({ x: STEP.x, y: STEP.y + 100 }, false);
    let overlapped = false;
    w.run(6000, ww => {
        // straight for the doorstep as the fade runs, then stand on it
        if (ww.exitAt === null) return;
        const p = ww.player.body.center;
        if (dist(p, STEP) > 2) {
            const d = dist(p, STEP), s = Math.min(d, 120 * STEP_MS / 1000);
            ww.player = makePlayer(p.x + (STEP.x - p.x) / d * s, p.y + (STEP.y - p.y) / d * s);
        }
        if (ww.out() && dist(ww.centre(), ww.player.body.center) < 20) overlapped = true;
    });
    assert.deepEqual(w.land, STEP, 'chosen before the fade: the doorstep was clear');
    assert.ok(overlapped, 'the player walked into them');
    assert.deepEqual(w.pushes, [], 'nobody pushed');
    assert.ok(dist(w.centre(), w.player.body.center) >= OWN_ROOM_PASS_APART_PX);
    assert.equal(w.sys.passing.size, 0, 'collision back');
});

test('no free spot at all, by themselves: inside, silent; out once there is room; out anyway at the limit', () => {
    const only = c => dist(c, STEP) < 1;   // the doorstep is the only floor
    const w = world({ floor: only });
    w.exit({ x: STEP.x, y: STEP.y + 10 }, false);
    w.run(10000);
    assert.equal(w.sys.isOffstage('ben'), true);
    assert.equal(w.exitAt, null);
    assert.deepEqual(w.notices, [], 'nothing shows');
    w.player = makePlayer(STEP.x, STEP.y + 60);
    w.run(OWN_ROOM_TICK_MS);
    assert.ok(w.exitAt !== null, 'out at the next look');
    assert.deepEqual(w.land, STEP);

    const v = world({ floor: only });
    v.exit({ x: STEP.x, y: STEP.y + 10 }, false);
    v.run(OWN_ROOM_SELF_WAIT_MS - 500);
    assert.equal(v.exitAt, null);
    v.run(1000);
    assert.ok(v.exitAt !== null, 'out anyway');
    v.run(4000);
    assert.deepEqual(v.pushes, [], 'nobody pushed');
    assert.ok(v.out() && dist(v.centre(), STEP) > 20, 'walked off');
    assert.equal(v.sys.passing.size, 0);
});

test('no free spot at all, called: "Step back" once through the door; out once there is room, or anyway after 6 s', () => {
    const only = c => dist(c, STEP) < 1;
    const w = world({ floor: only });
    w.exit({ x: STEP.x + 15, y: STEP.y + 10 }, true);
    w.run(OWN_ROOM_CALL_DELAY_MS + 2000);
    assert.equal(w.exitAt, null);
    assert.deepEqual(w.notices.map(n => n[0]), ['Step back from the door.']);
    assert.equal(w.events.some(e => e[0] === 'call_out_answered:ben'), false, '"coming out" only as they step out');
    w.player = makePlayer(STEP.x + 50, STEP.y + 10);
    w.run(OWN_ROOM_TICK_MS);
    assert.ok(w.exitAt !== null);
    assert.equal(w.events.some(e => e[0] === 'call_out_answered:ben'), true);

    const v = world({ floor: only });
    v.exit({ x: STEP.x, y: STEP.y + 10 }, true);
    v.run(OWN_ROOM_CALL_DELAY_MS + OWN_ROOM_CALLED_WAIT_MS - 500);
    assert.equal(v.exitAt, null);
    v.run(1000);
    assert.ok(v.exitAt !== null, 'out anyway after 6 s');
    assert.equal(v.notices.length, 1);
    v.run(4000);
    assert.deepEqual(v.pushes, []);
    assert.equal(v.sys.passing.size, 0);
});

// Out on top of the player (no room, the limit passed), then each way the pass can end
function overlapping() {
    const w = world({ floor: c => dist(c, STEP) < 1 });
    w.exit({ ...STEP }, true);
    w.run(OWN_ROOM_CALL_DELAY_MS + OWN_ROOM_CALLED_WAIT_MS + 1000);
    assert.ok(w.out(), 'out');
    w.route = null; w.needsAt = null;   // standing still on the player
    w.sys.onArrived('ben');             // ... which is where they were going
    assert.equal(w.sys.passesPlayer('ben'), true);
    return w;
}

for (const [path, act] of [
    ['room change (the player far off)', w => { w.player = makePlayer(2000, 2000); }],
    ['unload (the sprite gone)', w => { w.gone = true; }],
    ['reload (reset)', w => { w.sys.reset(); }],
    ['knock-out', w => { w.ko = true; }],
    ['a walk-in or walk-out takes them over', w => { w.sys.release('ben', 'walk_out'); }],
    ['hidden again', w => { w.sp.body.enable = false; }],
    ['the time limit, standing on each other', w => { w.nowMs += OWN_ROOM_PASS_MAX_MS; }]
]) {
    test(`collision restored: ${path}`, () => {
        const w = overlapping();
        act(w);
        w.sys.tick();
        assert.equal(w.sys.passesPlayer('ben'), false);
        assert.equal(w.sys.passing.size, 0);
        if (path.startsWith('reload')) assert.equal(w.out(), true);
    });
}

test('collision restored: a conversation holds the pass while they talk, then it ends', () => {
    const w = overlapping();
    w.chat = true;
    w.run(OWN_ROOM_PASS_MAX_MS * 2);
    assert.equal(w.sys.passesPlayer('ben'), true, 'no push mid-conversation');
    w.chat = false;
    w.player = makePlayer(STEP.x + 60, STEP.y);
    w.run(STEP_MS);
    assert.equal(w.sys.passesPlayer('ben'), false);
    const v = overlapping();
    v.chat = true;
    v.run(5000);
    v.chat = false;
    v.run(OWN_ROOM_PASS_MAX_MS);
    assert.equal(v.sys.passesPlayer('ben'), false, 'the limit after the conversation');
});

test('collision restored: interrupted during the fade (walk-out, reset): the guest whole, no pass left', () => {
    for (const act of [w => w.sys.release('ben', 'walk_out'), w => w.sys.reset()]) {
        const w = world();
        w.exit({ x: STEP.x, y: STEP.y + 10 }, false);
        w.run(OWN_ROOM_TICK_MS);
        assert.equal(w.sys.records.get('ben')?.phase, 'exiting');
        assert.equal(w.sys.passesPlayer('ben'), true);
        act(w);
        assert.equal(w.sys.passing.size, 0);
        assert.equal(w.sys.records.has('ben'), false);
        assert.equal(w.sp.alpha, 1);
    }
});

test('a fade that never ends: the watchdog brings them out on the landing, walking, and the pass ends', () => {
    const w = world();
    w.exit({ x: STEP.x, y: STEP.y + 10 }, true);
    w.sys.env.tween = (s, props, ms, done) => { if (props.alpha === 1) { w.exitAt = w.nowMs; w.land = w.sys.records.get('ben').land; } };
    w.run(OWN_ROOM_CALL_DELAY_MS + 5000);
    assert.ok(w.out(), 'out');
    assert.equal(w.sp.alpha, 1);
    assert.ok(dist(w.land, w.player.body.center) >= OWN_ROOM_LAND_CLEAR_PX);
    w.run(3000);
    assert.ok(w.movedAt !== null && w.movedAt - w.fadeEndAt <= 500, 'walking');
    assert.ok(w.arrivedAt !== null, 'reached their next place');
    assert.equal(w.sys.passing.size, 0);
});

test('urgent, no `to`: in the hall at once, clear of the player, passing until apart', () => {
    const w = world();
    w.exit({ x: STEP.x, y: STEP.y + 5 }, false);
    w.clockMs -= 31000;   // still mid stay
    w.sys.callOut('ben', { urgent: true });
    assert.ok(w.out());
    assert.ok(dist(w.centre(), w.player.body.center) >= OWN_ROOM_LAND_CLEAR_PX);
    w.sys.tick();
    assert.equal(w.sys.passing.size, 0, 'apart already');
});

for (const called of [false, true]) {
    for (const d of [31, 35, 39, 41]) {
        test(`${called ? 'called' : 'by themselves'}, player ${d} px in front, in the way of the walk: no stop over 0.5 s, player not moved`, () => {
            const w = world();
            const dest = { x: STEP.x, y: 260 };
            w.dest = dest;
            if (called) {
                w.sys.env.roomCell = () => dest;
                const callOut = w.sys.callOut.bind(w.sys);
                w.sys.callOut = id => callOut(id, { to: { room: 'hall', x: 4, y: 7 } });
            }
            w.exit({ x: STEP.x, y: STEP.y + d }, called);
            const before = { ...w.player.body.center };
            let last = null, stop = 0, longest = 0;
            w.run(called ? OWN_ROOM_CALL_DELAY_MS + 6000 : 6000, ww => {
                if (ww.fadeEndAt === null || ww.arrivedAt !== null) return;
                const c = ww.centre();
                stop = last && dist(c, last) < 0.5 ? stop + STEP_MS : 0;
                longest = Math.max(longest, stop);
                last = { ...c };
            });
            assert.ok(w.arrivedAt !== null && dist(w.centre(), dest) <= 1, `reached (at ${JSON.stringify(w.centre())})`);
            assert.ok(longest <= 500, `stopped ${longest} ms`);
            assert.deepEqual(w.pushes, [], 'nobody pushed');
            assert.deepEqual(w.player.body.center, before, 'the player not moved');
            assert.equal(w.sys.passesPlayer('ben'), false, 'collision back');
            assert.equal(w.sys.passing.size, 0);
        });
    }
}

test('the pass needs both: the walk (or arrival) and the gap', () => {
    const w = world();
    w.exit({ x: STEP.x, y: STEP.y + 100 }, false);
    w.dest = { x: STEP.x, y: STEP.y };   // nowhere to go
    w.run(OWN_ROOM_FADE_MS + OWN_ROOM_TICK_MS);
    w.route = null; w.needsAt = null;
    w.player = makePlayer(2000, 2000);
    assert.equal(w.sys.passesPlayer('ben'), true, 'far apart, not walked');
    w.sp.y += OWN_ROOM_PASS_WALK_PX - 1;
    assert.equal(w.sys.passesPlayer('ben'), true, 'walked too little');
    const c = w.centre();
    w.player = makePlayer(c.x, c.y + 1);
    w.sp.y += 1;
    assert.equal(w.sys.passesPlayer('ben'), true, 'walked, still on the player');
    w.player = makePlayer(c.x + OWN_ROOM_PASS_APART_PX + 1, c.y);
    assert.equal(w.sys.passesPlayer('ben'), false);
});

test('npc_arrived from the dispatcher ends the walking half of the pass', () => {
    const subs = {};
    globalThis.window = { eventDispatcher: { on: (n, f) => { subs[n] = f; }, emit: () => {} } };
    try {
        const sys = installOwnRooms({});
        sys.stop();
        sys.passing.set('ben', { since: 0, seen: 0, armed: true });
        subs['npc_arrived:*']({ npcId: 'ben' });
        assert.equal(sys.passing.get('ben').walked, true);
    } finally { delete globalThis.window; }
});

// ── the real behaviour layer with the pass on: no stop, turn or backing away for the player ──

globalThis.window = {};   // npc-behavior.js's imports assign to window at module top
const { NPCBehavior } = await import('../../public/break_escape/js/systems/npc-behavior.js');
delete globalThis.window;

/** The guest passing and on the player, both standing on the landing; a needs walk to the east. */
function onThePlayer({ patrol = true } = {}) {
    const w = overlapping();
    const c = w.centre();
    w.player = makePlayer(c.x, c.y);
    const b = Object.create(NPCBehavior.prototype);
    const got = { vel: [0, 0], faced: 0 };
    Object.assign(b, {
        npcId: 'ben', direction: 'down', isMoving: false, _stopOnArrival: true, _moveYieldsToPlayer: true,
        sprite: { body: { setVelocity: (x, y) => { got.vel = [x, y]; } } },
        config: { hostile: {}, facePlayer: true, facePlayerDistanceSq: 96 * 96,
            personalSpace: { enabled: true, distanceSq: 48 * 48, backAwaySpeed: 30 },
            patrol: { enabled: patrol, pauseForPlayer: true, speed: 64, changeDirectionInterval: 1e9, waypoints: [] } },
        npcBodyPos: () => w.centre(), canSeePlayerToFace: () => true, playAnimation: () => {},
        calculateDirection: () => 'right', facePlayer: () => { got.faced++; }, _clearPatrolPathDebug: () => {},
        _drawPatrolPathDebug: () => {}, lastPatrolChange: 0, patrolReachedTime: 0, pathIndex: 0,
        patrolTarget: { x: c.x + 100, y: c.y }, currentPath: [{ x: c.x + 100, y: c.y }], pathFollowingActive: true
    });
    const playerPos = () => ({ ...w.player.body.center });
    const win = fn => {
        const prev = globalThis.window;
        globalThis.window = { npcOwnRooms: w.sys, player: w.player, rooms: {} };
        try { return fn(globalThis.window); } finally { globalThis.window = prev; }
    };
    const state = () => win(() => b.determineState(playerPos()));
    const frame = () => win(() => b.executeState(b.determineState(playerPos()), 1000, 16, playerPos()));
    return { w, b, got, win, state, frame, playerPos };
}

test('pass on, the player standing still on the guest: they walk on at once, whatever pause was running', () => {
    const t = onThePlayer();
    Object.assign(t.b, { isSettling: true, settleEndTime: 1200, settleDuration: 300, _playerPass: { active: true }, _playerDetour: {}, _avoid: { since: 0 } });
    t.w.env.dropPlayerHolds = () => t.b.dropPlayerHolds();
    t.w.sys.env.dropPlayerHolds = t.w.env.dropPlayerHolds;
    t.w.sys._armPass('ben');
    assert.equal(t.b.isSettling, false);
    assert.equal(t.b._playerPass, null);
    assert.equal(t.b._playerDetour, null);
    assert.equal(t.state(), 'patrol');
    t.frame();
    assert.deepEqual(t.got.vel, [64, 0]);
    assert.equal(t.got.faced, 0);
});

test('pass on: a guest with no walk yet neither turns nor backs away; dwelling does not turn to the player', () => {
    const t = onThePlayer({ patrol: false });
    assert.equal(t.state(), 'idle');
    const d = onThePlayer();
    d.b.patrolTarget.dwellTime = 5000;
    d.b.patrolReachedTime = 900;
    d.b.pathFollowingActive = false;
    d.frame();
    assert.equal(d.got.faced, 0);
});

test('after the pass ends the guest faces and gives the player room as before', () => {
    for (const patrol of [true, false]) {
        const t = onThePlayer({ patrol });
        t.w.sys.passing.clear();
        assert.equal(t.state(), 'maintain_space');
        t.b.config.personalSpace.enabled = false;
        assert.equal(t.state(), 'face_player');
        t.frame();
        assert.equal(t.got.faced, 1);
        assert.deepEqual(t.got.vel, [0, 0]);
    }
});

test('pass on but hostile or in a conversation: as today', () => {
    for (const extra of [
        { npcHostileSystem: { isNPCHostile: () => true, isNPCKO: () => false }, endingStoodDown: () => true },
        { npcNeedsSystem: { world: { inChatWith: () => true } } }
    ]) {
        const t = onThePlayer({ patrol: false });
        t.win(win => {
            Object.assign(win, extra);
            assert.equal(t.b.determineState(t.playerPos()), 'maintain_space');
        });
    }
});
