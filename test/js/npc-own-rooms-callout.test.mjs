// Calling a guest out of their own room (BRIEF_CALLOUT): answers and no-answers, where they go, staySeconds,
// urgent, knocking, a reload mid-call, and the needs side (callOutVisit / callOutHold). Stub world, instant tweens.
// Run with: node test/js/npc-own-rooms-callout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    OwnRooms, installOwnRooms, normaliseCallOut, OWN_ROOM_CALL_DELAY_MS, OWN_ROOM_CALL_STAY_S,
    OWN_ROOM_CALL_STAY_MIN_S, OWN_ROOM_CALL_STAY_MAX_S, OWN_ROOM_KNOCK_GAP_MS, OWN_ROOM_KNOCK_OFFER_MS,
    OWN_ROOM_SELF_OPEN_MS, OWN_ROOM_TICK_MS, OWN_ROOM_CLEAR_PX, OWN_ROOM_BODY_PX, OWN_ROOM_STEP_BACK_MS,
    OWN_ROOM_KNOCK_LAPSE_MS, OWN_ROOM_BLOCKED_MS
} from '../../public/break_escape/js/systems/npc-own-rooms.js';
import { NPCNeedsSystem } from '../../public/break_escape/js/systems/npc-needs.js';
import NPCManager from '../../public/break_escape/js/systems/npc-manager.js';
import { makeOpenRoomWorld, secs } from './fixtures/needs-open-room-world.mjs';

function sprite(x, y) {
    return {
        x, y, alpha: 1, visible: true, body: { enable: true },
        setPosition(nx, ny) { this.x = nx; this.y = ny; },
        setAlpha(a) { this.alpha = a; },
        setVisible(v) { this.visible = v; }
    };
}

function world({ knock = { label: 'Knock' }, npcs = ['ana', 'ben'] } = {}) {
    const g = { key: 'k1', open: false, cx: 200, cy: 100, securedRoom: 'bedroom',
        cfg: { ownRoom: true, openFor: npcs, serves: [{ officeType: 'bed' }], knock } };
    const w = {
        nowMs: 100000, clockMs: 0, rooms: {}, events: [], visits: [], holds: [], shutOuts: [], shut: [], ended: 0,
        ko: new Set(), chat: new Set(), mapped: new Set(), held: new Set(), player: { x: 600, y: 600 }, g,
        sprites: Object.fromEntries(npcs.map((id, i) => [id, sprite(200 + i * 40, 160)])),
        levels: Object.fromEntries(npcs.map(id => [id, { rest: 20 }]))
    };
    w.env = {
        now: () => w.nowMs,
        clock: () => w.clockMs,
        doorGates: () => ({ groupAtPosition: () => g, open: gg => { gg.open = true; return true; } }),
        rooms: () => w.rooms,
        sprite: id => w.sprites[id] || null,
        player: () => w.player,
        isKO: id => w.ko.has(id), isHostile: () => false,
        inChat: id => w.chat.has(id), minigameOpen: () => false,
        hiddenByMapping: id => w.mapped.has(id), storyHeld: id => w.held.has(id),
        unseat: () => {}, face: () => {}, holdOpen: () => {}, openSettledAt: () => 0,
        shutBehind: (gg, id) => { gg.open = false; w.shut.push(id); },
        placeBody: (sp, x, y) => { sp.setPosition(x, y); sp.body.enable = true; },
        tween: (sp, props, ms, done) => { Object.assign(sp, props); done(); },
        stopTween: () => {},
        jobNeed: () => 'rest', needLevels: id => ({ ...w.levels[id] }), urgentAt: () => 40,
        setNeeds: (id, set) => Object.assign(w.levels[id], set),
        emit: (name, data) => w.events.push([name, data]),
        notice: text => (w.notices ||= []).push(text),
        mapped: name => !!w.lines?.includes(name),
        otherNpcPositions: () => [],
        cellAt: (x, y) => ({ x, y }),
        roomCell: (roomId, x, y) => (roomId === 'nowhere' ? null : { x: 1000 + x * 32, y: 2000 + y * 32 }),
        callVisit: (id, at, s) => { w.visits.push([id, at, s]); return true; },
        holdNeeds: id => w.holds.push(id),
        shutOut: id => w.shutOuts.push(id),
        endMinigame: () => { w.ended++; }
    };
    w.sys = new OwnRooms(w.env);
    w.door = { roomId: 'bedroom', fromRoom: 'hall', x: 200, y: 96, gate: true, lockedRoom: true };
    // in through the (shut) gate: open it, and the instant tween takes them inside
    w.enter = (id = 'ana') => { g.open = true; const h = w.sys.enterFor(w.door, id); g.open = false; return h; };
    w.later = ms => { w.nowMs += ms; w.clockMs += ms; w.sys.tick(); };
    w.last = prefix => w.events.filter(e => e[0].startsWith(prefix)).at(-1);
    return w;
}

test('normaliseCallOut: defaults, to shapes, staySeconds limits, urgent', () => {
    assert.deepEqual(normaliseCallOut(), { to: null, staySeconds: OWN_ROOM_CALL_STAY_S, urgent: false });
    assert.deepEqual(normaliseCallOut({ to: 'desk' }).to, { objectId: 'desk' });
    assert.deepEqual(normaliseCallOut({ to: { room: 'hall', x: '3', y: 4 } }).to, { room: 'hall', x: 3, y: 4 });
    assert.equal(normaliseCallOut({ to: { room: 'hall', x: 'a', y: 4 } }).to, null);
    assert.equal(normaliseCallOut({ staySeconds: 1 }).staySeconds, OWN_ROOM_CALL_STAY_MIN_S);
    assert.equal(normaliseCallOut({ staySeconds: 999 }).staySeconds, OWN_ROOM_CALL_STAY_MAX_S);
    assert.equal(normaliseCallOut({ staySeconds: null }).staySeconds, OWN_ROOM_CALL_STAY_S);
    assert.equal(normaliseCallOut({ urgent: 'yes' }).urgent, false);
});

for (const [reason, set] of [
    ['ko', w => w.ko.add('ana')],
    ['chat', w => w.chat.add('ana')],
    ['held', w => w.held.add('ana')],
    ['held', w => w.mapped.add('ana')]
]) {
    test(`no answer '${reason}': nothing moves`, () => {
        const w = world();
        w.enter();
        set(w);
        assert.deepEqual(w.sys.callOut('ana'), { answered: false, reason });
        assert.deepEqual(w.last('call_out_no_answer')[1], { npcId: 'ana', roomId: 'bedroom', reason });
        assert.equal(w.sys.records.get('ana').called, undefined);
        assert.equal(w.sprites.ana.visible, false);
    });
}

test("no answer 'not_inside' (never went in, or still at the door) and 'already_called'", () => {
    const w = world();
    assert.equal(w.sys.callOut('ana').reason, 'not_inside');
    w.sys.enterFor(w.door, 'ana');   // the gate is shut: still approaching
    assert.equal(w.sys.callOut('ana').reason, 'not_inside');
    w.g.open = true;
    w.sys.tick();
    assert.equal(w.sys.callOut('ana').answered, true);
    assert.equal(w.last('call_out_answered'), undefined, 'not "coming out" until they step out');
    assert.equal(w.sys.callOut('ana').reason, 'already_called');
    assert.equal(w.last('call_out_no_answer')[1].reason, 'not_inside', 'no event for a second call');
    w.later(OWN_ROOM_CALL_DELAY_MS);
    assert.deepEqual(w.last('call_out_answered'), ['call_out_answered:ana', { npcId: 'ana', roomId: 'bedroom', urgent: false }]);
});

test('comes out after the delay, to the doorstep by default, with a partial restore; the door shuts behind', () => {
    const w = world();
    w.enter();
    w.shut.length = 0;
    w.later(5000);
    w.sys.callOut('ana');
    w.later(OWN_ROOM_CALL_DELAY_MS - 1);
    assert.equal(w.sys.isOffstage('ana'), true);
    w.later(1);
    assert.equal(w.sys.isOffstage('ana'), false);
    assert.equal(w.sprites.ana.visible, true);
    assert.deepEqual(w.visits, [['ana', { cell: { x: 200, y: 164 } }, OWN_ROOM_CALL_STAY_S]]);
    assert.ok(w.levels.ana.rest > 20 && w.levels.ana.rest < 100, `partial restore (${w.levels.ana.rest})`);
    assert.deepEqual(w.shut, ['ana']);
    assert.equal(w.g.open, false);
    assert.deepEqual(w.rooms, {}, 'the room is never loaded');
});

test('to an object id, and to a room cell, for staySeconds; an unknown room falls back to the doorstep', () => {
    for (const [to, at] of [
        ['desk', { objectId: 'desk' }],
        [{ room: 'hall', x: 2, y: 1 }, { cell: { x: 1064, y: 2032, roomId: 'hall' } }],
        [{ room: 'nowhere', x: 2, y: 1 }, { cell: { x: 200, y: 164 } }]
    ]) {
        const w = world();
        w.enter();
        w.sys.callOut('ana', { to, staySeconds: 15 });
        w.later(OWN_ROOM_CALL_DELAY_MS);
        assert.deepEqual(w.visits, [['ana', at, 15]]);
    }
});

test('a called guest with nowhere clear to come out: "Step back" once through the door, out as soon as there is room', () => {
    const w = world();
    w.sys.env.onFloor = () => false;   // no cell beside the door: only the doorstep
    w.enter();
    w.player = { x: 200, y: 140 };     // 20 px off the doorstep
    w.sys.callOut('ana');
    w.later(OWN_ROOM_CALL_DELAY_MS);
    w.later(1000);
    assert.equal(w.sys.isOffstage('ana'), true);
    assert.deepEqual(w.notices, ['Step back from the door.']);
    w.later(1000);
    assert.equal(w.notices.length, 1, 'said once');
    w.player = { x: 200, y: 110 };     // in the doorway itself, 50 px off the doorstep
    w.later(250);
    assert.equal(w.sys.isOffstage('ana'), false);
    assert.deepEqual([w.sprites.ana.x, w.sprites.ana.y], [200, 160], 'on the doorstep');
});

test('called while still stepping in: finishes the step, then out', () => {
    const w = world();
    const live = [];
    w.sys.env.tween = (sp, props, ms, done) => live.push(() => { Object.assign(sp, props); done(); });
    w.enter();
    assert.equal(w.sys.records.get('ana').phase, 'entering');
    assert.equal(w.sys.callOut('ana').answered, true);
    live.shift()();
    w.later(OWN_ROOM_CALL_DELAY_MS);
    live.shift()();
    assert.equal(w.visits.length, 1);
});

test('urgent with no to: out at once, visible, held, no visit', () => {
    const w = world();
    w.enter();
    w.sys.callOut('ana', { urgent: true });
    const sp = w.sprites.ana;
    assert.deepEqual([sp.visible, sp.body.enable, sp.alpha], [true, true, 1]);
    assert.deepEqual(w.holds, ['ana']);
    assert.deepEqual(w.visits, []);
    assert.equal(w.sys.state().length, 0);
    assert.equal(w.last('npc_left_own_room')[1].how, 'called');
});

test('urgent during the fade in, or during the step out: never left invisible, and held', () => {
    for (const phase of ['entering', 'exiting']) {
        const w = world();
        const live = [];
        w.sys.env.tween = (sp, props, ms, done) => live.push(() => { Object.assign(sp, props); done(); });
        w.enter();
        if (phase === 'exiting') { live.shift()(); w.later(40000); }
        assert.equal(w.sys.records.get('ana').phase, phase);
        w.sys.callOut('ana', { urgent: true });
        const sp = w.sprites.ana;
        assert.deepEqual([sp.visible, sp.body.enable, sp.alpha], [true, true, 1], phase);
        assert.deepEqual(w.holds, ['ana'], phase);
        if (phase === 'exiting') assert.equal(w.levels.ana.rest, 100, 'a stay served in full is restored');
    }
});

test('urgent with a to: out at the next tick, no delay, not held', () => {
    const w = world();
    w.enter();
    w.sys.callOut('ana', { urgent: true, to: 'desk' });
    w.later(0);
    assert.deepEqual(w.visits, [['ana', { objectId: 'desk' }, OWN_ROOM_CALL_STAY_S]]);
    assert.deepEqual(w.holds, []);
});

test('knock: calls the owner inside, once every 10 s per door', () => {
    const w = world();
    w.enter('ben');
    assert.equal(w.sys.knock(w.g), true);
    assert.deepEqual(w.events.slice(-2), [
        ['door_knocked:bedroom', { roomId: 'bedroom', npcId: 'ben' }],
        ['call_out:ben', { source: 'knock' }]]);
    w.nowMs += OWN_ROOM_KNOCK_GAP_MS - 1;
    assert.equal(w.sys.canKnock(w.g), false);
    assert.equal(w.sys.knock(w.g), false);
    assert.equal(w.sys.armKnock(w.g), false);
    assert.deepEqual(w.sys.knockToastAction(), {});
    assert.equal(w.sys.canKnock({ ...w.g }), true, 'another door has its own clock');
    w.nowMs += 1;
    assert.equal(w.sys.knock(w.g), true);
});

test('a knock is never silent: "You knock.", then "No answer." unless the mission says it', () => {
    const w = world();
    w.sys.knock(w.g);
    assert.deepEqual(w.notices, ['You knock.']);
    w.sys.callOut('ana', { source: 'knock' });   // as the dispatcher passes the knock on
    assert.deepEqual(w.notices, ['You knock.', 'No answer.']);
    w.notices.length = 0;
    w.lines = ['call_out_no_answer:ana'];
    w.g.direction = 'north';
    w.sys.callOut('ana', { source: 'knock' });
    w.sys.callOut('ana');   // a mapping's own call_out: nothing from the engine
    assert.deepEqual(w.notices, []);
});

test('knock with nobody inside calls the first openFor', () => {
    const w = world();
    w.sys.knock(w.g);
    assert.equal(w.last('call_out:')[0], 'call_out:ana');
});

test('no gate.knock: no offer, no toast action, no knock', () => {
    const w = world({ knock: null });
    w.enter();
    w.events.length = 0;
    assert.equal(w.sys.armKnock(w.g), false);
    assert.deepEqual(w.sys.knockToastAction(), {});
    assert.equal(w.sys.offerKnockTo({ ensureControlsRow: () => { throw new Error('not asked'); } }, 'pin'), false);
    assert.equal(w.sys.knock(w.g), false);
    assert.deepEqual(w.events, []);
});

test('the offer: one shot, lock screens only, expires; the toast action knocks', () => {
    const w = world();
    w.enter();
    w.sys.armKnock(w.g);
    assert.equal(w.sys.offerKnockTo({}, 'person-chat'), false);
    const a = w.sys.knockToastAction().action;
    assert.equal(a.label, 'Knock');
    assert.deepEqual(w.sys.knockToastAction(), {}, 'taken once');
    a.onPress();
    assert.equal(w.ended, 1);
    assert.equal(w.last('call_out:')[0], 'call_out:ana');

    w.nowMs += OWN_ROOM_KNOCK_GAP_MS;
    w.sys.armKnock(w.g);
    w.nowMs += OWN_ROOM_KNOCK_OFFER_MS + 1;
    assert.deepEqual(w.sys.knockToastAction(), {});

    const made = [];
    globalThis.document = { createElement: () => ({ addEventListener(n, fn) { this.click = fn; } }) };
    w.sys.armKnock(w.g);
    assert.equal(w.sys.offerKnockTo({ ensureControlsRow: () => ({ appendChild: b => made.push(b) }) }, 'lockpicking'), true);
    assert.equal(made[0].textContent, 'Knock');
    delete globalThis.document;
});

test('installed: call_out:<npcId> from the dispatcher reaches callOut', () => {
    const on = [];
    globalThis.window = { eventDispatcher: { on: (p, fn) => on.push([p, fn]), emit: () => {} } };
    const w = world();
    const sys = installOwnRooms(w.env);
    sys.stop();
    const got = [];
    sys.callOut = (id, data) => got.push([id, data]);
    assert.equal(on[0][0], 'call_out:*');
    on[0][1]({ staySeconds: 9 }, 'call_out:ana');
    assert.deepEqual(got, [['ana', { staySeconds: 9 }]]);
    delete globalThis.window;
});

test('a reload in the middle of a call: nothing carries over, a second call finds nobody inside', () => {
    const w = world();
    w.enter();
    w.sys.callOut('ana');
    w.sys.reset();   // the scene going
    assert.equal(w.sys.state().length, 0);
    assert.equal(w.sprites.ana.visible, true);
    const after = world();   // the reloaded page: a new system, guests at their usual spots
    assert.equal(after.sys.callOut('ana').reason, 'not_inside');
    assert.equal(after.sprites.ana.visible, true);
    assert.deepEqual(after.visits, []);
});

// ── an urgent call always wins ──

const urgentCases = {
    'walking to the door (not yet at it)': () => {},
    'waiting at the door for the gate': w => w.sys.enterFor(w.door, 'ana'),
    'needs held by a script': w => w.held.add('ana'),
    'needs held while inside': w => { w.enter(); w.held.add('ana'); },
    'inside': w => w.enter(),
    'in a chat': w => { w.enter(); w.chat.add('ana'); },
    'another call pending': w => { w.enter(); w.sys.callOut('ana'); },
    'out on an earlier call': w => { w.enter(); w.sys.callOut('ana'); w.later(OWN_ROOM_CALL_DELAY_MS); }
};
for (const [name, set] of Object.entries(urgentCases)) {
    test(`urgent wins: ${name}`, () => {
        const w = world();
        set(w);
        assert.equal(w.sys.callOut('ana', { urgent: true }).answered, true);
        assert.equal(w.last('call_out_answered')[1].urgent, true);
        assert.deepEqual(w.holds, ['ana']);
        assert.deepEqual(w.shutOuts, ['ana']);
        assert.equal(w.sys.records.has('ana'), false);
        assert.equal(w.sprites.ana.visible, true);
    });
    test(`urgent with to wins: ${name}`, () => {
        const w = world();
        set(w);
        const before = w.visits.length;
        assert.equal(w.sys.callOut('ana', { urgent: true, to: 'desk' }).answered, true);
        w.later(0);
        assert.deepEqual(w.visits.slice(before).map(v => v[1]), [{ objectId: 'desk' }]);
        assert.equal(w.sys.records.has('ana'), false);
    });
}

test('urgent is refused only for knocked out and hidden by the mission', () => {
    for (const [reason, set] of [['ko', w => w.ko.add('ana')], ['held', w => w.mapped.add('ana')]]) {
        const w = world();
        w.enter();
        set(w);
        assert.deepEqual(w.sys.callOut('ana', { urgent: true }), { answered: false, reason });
    }
});

test('urgent callOutVisit: ends a script hold, drops the job and an earlier call', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 90, ben: 90, cara: 90 }, knownRooms: null });
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, secs(1));
    sys.callOutVisit('ana', { objectId: 'ben_desk' }, 60);
    w.step(sys, 1);
    sys.control('ana', 'suspend');
    assert.equal(sys.callOutVisit('ana', { cell: { x: 260, y: 200 } }, 6, { urgent: true }), true);
    const s = sys.states.get('ana');
    assert.equal(s.scriptSuspended, false);
    w.step(sys, 1);
    assert.equal(s.job.visit.useSeconds, 6);
    assert.equal(s.visits.length, 0);
});

// ── needs side ──

test('callOutVisit: ahead of an earlier queued visit, stays the given time, and needsMinHomeS does not hold it', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 90, ben: 90, cara: 90 }, knownRooms: null, leash: { ana: { needsMinHomeS: 120 } } });
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, secs(1));
    sys.states.get('ana').homeHold = { ms: 120000, since: null };
    assert.equal(sys.enqueueVisit('ana', { at: { objectId: 'ben_desk' } }), true);
    assert.equal(sys.callOutVisit('ana', { cell: { x: 260, y: 200 } }, 6), true);
    assert.equal(sys.states.get('ana').visits[0].data.callOut, true);
    w.step(sys, 1);
    const job = sys.states.get('ana').job;
    assert.equal(job.visit.data.callOut, true);
    assert.equal(job.visit.useSeconds, 6);
    w.until(sys, () => w.log(sys, 'ana', 'visit_done').length >= 2, secs(60));
    assert.equal(w.log(sys, 'ana', 'visit_done')[1].target, 'ben_desk', 'the earlier visit still happens, second');
    assert.equal(sys.callOutVisit('nobody', { objectId: 'x' }, 6), false);
});

test('the walk home on unblocking does not cancel the call-out visit', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 90, ben: 90, cara: 90 }, knownRooms: null });
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, secs(1));
    const s = sys.states.get('ana');
    s.blocked = true;        // was offstage
    s.atPost = false;
    sys.callOutVisit('ana', { cell: { x: 260, y: 200 } }, 6);
    w.step(sys, 1);
    assert.equal(s.blocked, false);
    assert.equal(s.mode, 'job');
    assert.equal(s.job.kind, 'visit');
    w.until(sys, () => w.log(sys, 'ana', 'visit_done').length === 1, secs(30));
    assert.equal(w.log(sys, 'ana', 'visit_done').length, 1);
});

test('callOutHold: suspended where they stand, no walk home, resumable', () => {
    const w = makeOpenRoomWorld({ hunger: { ana: 90, ben: 90, cara: 90 }, knownRooms: null });
    const sys = w.start(NPCNeedsSystem);
    w.step(sys, secs(1));
    const s = sys.states.get('ana');
    s.blocked = true;
    s.atPost = false;
    assert.equal(sys.callOutHold('ana'), true);
    w.step(sys, secs(5));
    assert.equal(s.scriptSuspended, true);
    assert.equal(s.mode, 'idle');
    sys.control('ana', 'resume');
    assert.equal(s.scriptSuspended, false);
});

test('a guest still at her desk does not get the door: it opens once she is in front of it', () => {
    const w = world();
    const sp = w.env.sprite('ana');
    const near = { x: sp.x, y: sp.y };
    sp.x = w.g.cx; sp.y = w.g.cy + 86;   // the desk chair (PROOF_own_rooms2)
    if (sp.body?.center) { sp.body.center.x = sp.x; sp.body.center.y = sp.y; }
    w.enter();
    w.later(OWN_ROOM_SELF_OPEN_MS);
    assert.equal(w.g.open, false, 'no door from across the floor');
    assert.equal(w.sys.records.get('ana').phase, 'approach');
    sp.x = near.x; sp.y = near.y;
    if (sp.body?.center) { sp.body.center.x = near.x; sp.body.center.y = near.y; }
    w.later(OWN_ROOM_TICK_MS);
    assert.notEqual(w.sys.records.get('ana').phase, 'approach');
});

// ── review round 2 and the live check ──

function needsReload(w, globals) {
    const w2 = makeOpenRoomWorld();
    Object.assign(w2.globals, globals);
    w2.world.setGlobal = (n, v) => { w2.globals[n] = v; };
    return w2.start(NPCNeedsSystem);
}

for (const [name, first] of [
    ['urgent, no to', sys => sys.callOutHold('ana')],
    ['urgent with to', sys => sys.callOutVisit('ana', { objectId: 'ben_desk' }, 6, { urgent: true })],
    ['urgent with to, then urgent with none', sys => { sys.callOutVisit('ana', { objectId: 'ben_desk' }, 6, { urgent: true }); sys.callOutHold('ana'); }]
]) {
    test(`${name}: the saved story hold stays, and holds again after a reload`, () => {
        const w = makeOpenRoomWorld();
        w.world.setGlobal = (n, v) => { w.globals[n] = v; };
        const sys = w.start(NPCNeedsSystem);
        sys.control('ana', 'suspend');
        assert.equal(w.globals.needs_hold_ana, true);
        first(sys);
        assert.equal(w.globals.needs_hold_ana, true);
        assert.equal(needsReload(w, w.globals).getState('ana').scriptSuspended, true);
    });
}

test('urgent hold of a guest the story does not hold is still not saved', () => {
    const w = makeOpenRoomWorld();
    w.world.setGlobal = (n, v) => { w.globals[n] = v; };
    const sys = w.start(NPCNeedsSystem);
    sys.callOutHold('ana');
    assert.equal(sys.getState('ana').scriptSuspended, true);
    assert.equal(needsReload(w, w.globals).getState('ana').scriptSuspended, false);
});

test('a knock while the owner walks up to the door: no "No answer.", and they go in', () => {
    const w = world();
    w.sys.enterFor(w.door, 'ana');
    assert.equal(w.sys.knock(w.g), true);
    w.sys.callOut('ana', { source: 'knock' });
    assert.deepEqual(w.notices, ['You knock.']);
    assert.equal(w.last('call_out_no_answer'), undefined);
    w.g.open = true;
    w.sys.tick();
    assert.equal(w.sys.isOffstage('ana'), true);
});

test('a knock calls the guest at the door before an absent one', () => {
    const w = world();
    w.sys.enterFor(w.door, 'ben');
    assert.equal(w.sys._knockOwner(w.g), 'ben');
});

test('a mapping silences the knock only if it could run now, asked before it fires', () => {
    for (const [runs, expected] of [[true, undefined], [false, ['No answer.']]]) {
        const w = world();
        let spent = false;
        const emit = w.sys.env.emit;
        w.sys.env.emit = (name, data) => { if (name.startsWith('call_out_no_answer')) spent = true; emit(name, data); };
        w.sys.env.mapped = () => runs && !spent;   // once only: false after it has fired
        w.sys.callOut('ana', { source: 'knock' });
        assert.deepEqual(w.notices, expected);
    }
});

test('NPCManager.wouldReact: condition, once-only and wildcard', () => {
    const proto = NPCManager.prototype;
    const m = (pattern, config) => ({
        eventListeners: new Map([['ana', [{ pattern, config: { handlerIndex: 0, ...config } }]]]),
        triggeredEvents: new Map(), getNPC: () => ({}), wouldReact: proto.wouldReact, _mappingWouldFire: proto._mappingWouldFire
    });
    assert.equal(m('call_out_no_answer:ana', {}).wouldReact('call_out_no_answer:ana', {}), true);
    assert.equal(m('call_out_no_answer:*', {}).wouldReact('call_out_no_answer:ana', {}), true);
    assert.equal(m('call_out_no_answer:ana', { condition: 'false' }).wouldReact('call_out_no_answer:ana', {}), false);
    const once = m('call_out_no_answer:ana', { once: true });
    once.triggeredEvents.set('ana:call_out_no_answer:ana:0', { count: 1, lastTime: 0 });
    assert.equal(once.wouldReact('call_out_no_answer:ana', {}), false);
});

const onCell = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 20;

for (const [name, raw] of [['urgent', { urgent: true }], ['urgent with to', { urgent: true, to: 'desk' }], ['knock', {}]]) {
    test(`${name}: a called guest is not put down on the player on the doorstep`, () => {
        const w = world();
        w.enter();
        w.player = { x: 200, y: 160 };   // the guest's own doorstep cell
        w.sys.callOut('ana', raw);
        w.later(OWN_ROOM_CALL_DELAY_MS);
        w.later(250);
        assert.equal(w.sys.isOffstage('ana'), false);
        assert.equal(onCell(w.sprites.ana, w.player), false, JSON.stringify(w.sprites.ana.x + ',' + w.sprites.ana.y));
        assert.ok(Math.hypot(w.sprites.ana.x - w.player.x, w.sprites.ana.y - w.player.y) >= 40, 'at least 40 px off the player');
        assert.ok(Math.hypot(w.sprites.ana.x - 200, w.sprites.ana.y - 160) <= 2 * 32, 'beside the door');
    });
}

function reloaded(before, set = () => {}) {
    const w = world();
    w.globals = { ...before.globals };
    w.env.getGlobal = n => w.globals[n];
    w.env.setGlobal = (n, v) => { w.globals[n] = v; };
    w.env.ownGates = () => [w.g];
    w.env.needsReady = () => true;
    w.sys = new OwnRooms(w.env);
    set(w);
    return w;
}
function insideBefore() {
    const w = reloaded({ globals: {} });
    w.enter();
    return w;
}

test('reload with a guest inside: inside again behind the shut door, and out after the stay', () => {
    const before = insideBefore();
    before.sys.reset();
    assert.ok(before.globals.own_room_in_ana, 'a scene reset keeps it');
    const w = reloaded(before);
    w.sys.tick();
    assert.equal(w.sys.isOffstage('ana'), true);
    assert.equal(w.sprites.ana.visible, false);
    assert.equal(w.sprites.ana.body.enable, false);
    assert.equal(w.g.open, false);
    assert.equal(w.events.length, 0, 'not announced as a new entry');
    w.later(60000);
    assert.equal(w.sys.isOffstage('ana'), false);
    assert.equal(w.sprites.ana.visible, true);
    assert.equal(w.globals.own_room_in_ana, '');
});

test('reload waits for the sprite and the needs', () => {
    const w = reloaded(insideBefore(), v => { v.env.needsReady = () => false; v.sys = new OwnRooms(v.env); });
    w.sys.tick();
    assert.equal(w.sys.isOffstage('ana'), false);
    w.sys.env.needsReady = () => true;
    w.sys.tick();
    assert.equal(w.sys.isOffstage('ana'), true);
});

for (const [name, set] of [
    ['a saved story hold', w => { w.globals.needs_hold_ana = true; }],
    ['hidden by the mission', w => w.mapped.add('ana')]
]) {
    test(`reload with ${name}: not put back inside`, () => {
        const w = reloaded(insideBefore(), set);
        w.sys.tick();
        assert.equal(w.sys.records.size, 0);
        assert.equal(w.globals.own_room_in_ana, '');
    });
}

test('once out, urgent call included, a reload does not put them back', () => {
    const w = insideBefore();
    w.sys.callOut('ana', { urgent: true });
    assert.equal(w.globals.own_room_in_ana, '');
});

test('a call in the first moment after a reload reaches the guest inside', () => {
    const w = reloaded(insideBefore());
    assert.equal(w.sys.callOut('ana').answered, true);
});

// ── after a knock: step back, lapse, the way out, a player in the way ──

const DOOR = { x: 200, y: 100 };   // a north door (the hall below it); its outer middle is (200, 132)
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Cells are a 32 px grid, ana inside, knocked for with the player at `player`; callVisit only records. */
function knocked({ player = { x: 600, y: 600 }, setup = () => {} } = {}) {
    const w = world();
    w.g.direction = 'north';
    w.paused = false;
    w.drops = 0;
    Object.assign(w.sys.env, { minigameOpen: () => w.paused, dropVisit: () => w.drops++ });
    setup(w);
    w.enter();
    w.player = player;
    w.sys.callOut('ana', { source: 'knock' });
    w.stand = ms => { for (let t = 0; t < ms; t += OWN_ROOM_TICK_MS) w.later(OWN_ROOM_TICK_MS); };
    w.said = () => (w.notices || []).filter(t => t === 'Step back from the door.').length;
    w.inside = () => w.sys.isOffstage('ana');
    w.spot = () => w.visits.at(-1)?.[1].cell;
    return w;
}

test('clear of the door: out after the delay to a tile off the door and off the doorway line', () => {
    const w = knocked();
    w.stand(OWN_ROOM_CALL_DELAY_MS);
    assert.equal(w.inside(), false);
    const c = w.spot();
    assert.ok(dist(c, DOOR) >= OWN_ROOM_CLEAR_PX && c.y > DOOR.y && Math.abs(c.x - DOOR.x) >= 32, JSON.stringify(c));
    assert.equal(w.said(), 0);
});

test('rule 1: within two tiles of the doorway they stay in; "Step back" once, then at most every 8 s', () => {
    const w = knocked({ player: { x: 200, y: 190 } });   // 58 px from the outer middle
    w.stand(OWN_ROOM_CALL_DELAY_MS);
    assert.equal(w.inside(), true);
    assert.equal(w.said(), 1);
    w.stand(OWN_ROOM_STEP_BACK_MS - OWN_ROOM_TICK_MS);
    assert.equal(w.said(), 1);
    w.stand(OWN_ROOM_TICK_MS);
    assert.equal(w.said(), 2);
    w.player = { x: 200, y: 600 };
    w.stand(OWN_ROOM_TICK_MS);
    assert.equal(w.inside(), false);
});

test('rule 1: far off but on the line they would walk: not used; another tile, or they wait', () => {
    const first = knocked();
    first.stand(OWN_ROOM_CALL_DELAY_MS);
    const w = knocked({ player: { ...first.spot() } });
    w.stand(OWN_ROOM_CALL_DELAY_MS);
    if (w.inside()) assert.equal(w.said(), 1);
    else assert.ok(dist(w.spot(), first.spot()) >= OWN_ROOM_BODY_PX);
    // one tile only, and the player on it
    const only = { x: 264, y: 196 };
    const v = knocked({ player: { ...only }, setup: s => { s.sys.env.onFloor = (g, c) => dist(c, only) < 1; s.sys.env.cellAt = (x, y) => ({ x: x + 0, y: y + 0 }); s.sys.env.cellAt = (x, y) => (Math.abs(x - 264) < 17 && Math.abs(y - 196) < 17 ? { ...only } : { x, y }); } });
    v.stand(OWN_ROOM_CALL_DELAY_MS);
    assert.equal(v.inside(), true);
    assert.equal(v.said(), 1);
});

test('rule 2: still close 30 s after the knock: it lapses with one "No answer.", paused time uncounted, a new knock works', () => {
    const w = knocked({ player: { x: 200, y: 185 }, setup: s => { s.g.cfg.serves = [{ need: 'rest', restores: 90, seconds: 600 }]; } });
    w.stand(10000);
    w.paused = true;
    w.stand(60000);
    w.paused = false;
    w.stand(OWN_ROOM_KNOCK_LAPSE_MS - 10000 - OWN_ROOM_TICK_MS);
    assert.equal(w.sys.records.get('ana').called.urgent, false);
    w.stand(OWN_ROOM_TICK_MS);
    assert.equal(w.sys.records.get('ana').called, null);
    const noAnswers = () => (w.notices || []).filter(t => t === 'No answer.').length;
    assert.equal(noAnswers(), 1);
    w.stand(10000);
    assert.equal(noAnswers(), 1, 'said once');
    assert.equal(w.inside(), true, 'back to the stay after a lapse');
    assert.equal(w.sys.knock(w.g), true);
    assert.equal(w.sys.callOut('ana', { source: 'knock' }).answered, true);
    w.player = { x: 600, y: 600 };
    w.stand(OWN_ROOM_CALL_DELAY_MS);
    assert.equal(w.inside(), false);
});

test('rule 3: only floor tiles of the outer room; with none they stay in and "No answer."', () => {
    const w = knocked({ setup: s => { s.sys.env.onFloor = (g, c) => c.x < 150; } });
    w.stand(OWN_ROOM_CALL_DELAY_MS);
    assert.ok(w.spot().x < 150);
    const v = knocked({ setup: s => { s.sys.env.onFloor = () => false; } });
    v.stand(OWN_ROOM_CALL_DELAY_MS * 3);
    assert.equal(v.inside(), true);
    assert.equal(v.visits.length, 0);
    assert.equal(v.notices.filter(t => t === 'No answer.').length, 1);
});

test('rule 4: the player steps into the way: stop, wait 3 s, then another tile', () => {
    const w = knocked();
    w.stand(OWN_ROOM_CALL_DELAY_MS);
    w.sys.passing.clear();   // the way-out pass is over (npc-own-rooms-exit-rule): they block again
    const first = w.spot();
    w.player = { ...first };
    w.stand(OWN_ROOM_TICK_MS);
    assert.equal(w.drops, 1);
    w.stand(OWN_ROOM_BLOCKED_MS - OWN_ROOM_TICK_MS);
    assert.equal(w.visits.length, 1);
    w.stand(OWN_ROOM_TICK_MS);
    assert.equal(w.visits.length, 2);
    assert.ok(dist(w.spot(), first) >= OWN_ROOM_BODY_PX);
});

test('rule 4: the way clears inside 3 s: on to the same tile; arrived, they are left alone', () => {
    const w = knocked();
    w.stand(OWN_ROOM_CALL_DELAY_MS);
    w.sys.passing.clear();   // the way-out pass is over (npc-own-rooms-exit-rule): they block again
    const first = w.spot();
    w.player = { ...first };
    w.stand(1000);
    w.player = { x: 600, y: 600 };
    w.stand(OWN_ROOM_TICK_MS);
    assert.deepEqual(w.spot(), first);
    assert.equal(w.visits.length, 2);
    w.sprites.ana.setPosition(first.x, first.y);
    w.stand(OWN_ROOM_TICK_MS);
    w.player = { ...first };
    w.stand(5000);
    assert.equal(w.drops, 1);
    assert.equal(w.sys.walking.size, 0);
});

test('a second knock: nothing new while inside, stepping out or walking off; again after going back in', () => {
    const w = world();
    w.lines = ['call_out_no_answer:ana'];
    w.g.direction = 'north';
    const knock = () => w.sys.callOut('ana', { source: 'knock' });
    const none = () => assert.ok(!w.last('call_out_no_answer') && !(w.notices || []).includes('No answer.'));
    w.enter();
    assert.equal(knock().answered, true);
    assert.equal(knock().reason, 'already_called');
    none();
    w.later(OWN_ROOM_CALL_DELAY_MS);   // out; the stub walk never moves them
    assert.equal(w.sys.walking.size, 1);
    assert.equal(knock().reason, 'leaving');
    none();
    w.enter();
    w.events.length = 0;
    assert.equal(knock().answered, true);
    w.later(OWN_ROOM_CALL_DELAY_MS);
    assert.equal(w.last('call_out_answered')[0], 'call_out_answered:ana');
});

test('callOutVisit replace: the walk to the old spot is dropped for the new one', () => {
    const calls = [];
    const s = { visits: [{ data: { callOut: true } }, { data: {} }], mode: 'job', job: { visit: { data: { callOut: true } } } };
    const sys = { states: new Map([['ana', s]]), callOutDrop: NPCNeedsSystem.prototype.callOutDrop, _abortJob: (st, why) => { calls.push(why); st.job = null; },
        enqueueVisit: (id, v) => { s.visits.push(v); return true; } };
    NPCNeedsSystem.prototype.callOutVisit.call(sys, 'ana', { cell: { x: 1, y: 2 } }, 40, { replace: true });
    assert.deepEqual(calls, ['called']);
    assert.equal(s.mode, 'idle');
    assert.equal(s.visits.length, 2);
    assert.equal(s.visits[0].at.cell.x, 1);
});
