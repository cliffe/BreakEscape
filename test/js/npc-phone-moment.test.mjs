// systems/npc-phone-moment.js and the needs system's phoneHold.
// Run with: node test/js/npc-phone-moment.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { session, secs, quiet } from './fixtures/needs-hold-session.mjs';
import { makeWorld } from './fixtures/needs-stub-world.mjs';
import { NPCNeedsSystem } from '../../public/break_escape/js/systems/npc-needs.js';

const {
    NpcPhoneMoment, installNpcPhoneMoment, muffledCutoff, CALL_HOLD_CAP_MS, CALL_NO_PANEL_MS, HANG_UP_LINGER_MS, BUZZ_BUBBLE_MS
} = await import('../../public/break_escape/js/systems/npc-phone-moment.js');
const { needsStop } = await import('../../public/break_escape/js/systems/seating.js');
const { wantedPose } = await import('../../public/break_escape/js/systems/npc-poses.js');

// A world with one loaded person, everything switchable
function world() {
    const f = { ko: false, hostile: false, hidden: false, offstage: false, dormant: false, chat: false };
    const sprite = { x: 10, y: 10, active: true, visible: true, scene: {}, body: { enable: true } };
    const behavior = { sprite, roomId: 'office', _walk: null };
    const holds = [], events = [];
    const s = { job: null, call: null };
    Object.assign(window, {
        npcHostileSystem: { isNPCKO: () => f.ko, isNPCHostile: () => f.hostile },
        npcManager: { isHiddenByMapping: () => f.hidden, getNPC: () => ({}) },
        npcOwnRooms: { isOffstage: () => f.offstage },
        roomDormancy: { isNpcDormant: () => f.dormant },
        npcBehaviorManager: { getBehavior: id => (id === 'ana' ? behavior : null) },
        npcNeedsSystem: {
            states: new Map([['ana', s]]), world: { inChatWith: () => f.chat },
            phoneHold: (id, on, o) => holds.push([id, on, o])
        },
        eventDispatcher: { emit: (n, d) => events.push([n, d]) },
        MinigameFramework: null, npcOfficeVisuals: null
    });
    return { f, s, sprite, behavior, holds, events, pm: new NpcPhoneMoment(null) };
}

test('stateOf: the state table, and what start returns for each', () => {
    const rows = [
        [w => {}, 'free', null],
        [w => { w.f.ko = true; }, 'ko', 'ko'],
        [w => { w.f.hidden = true; }, 'gone', 'hidden'],
        [w => { w.sprite.body.enable = false; }, 'gone', 'hidden'],
        [w => { w.f.hostile = true; }, 'hostile', 'hostile'],
        [w => { w.s.call = { phoneId: 'p', until: 1 }; }, 'busy', 'desk-phone'],
        [w => { w.s.job = { phone: true }; }, 'busy', 'answering'],
        [w => { w.s.scriptSuspended = true; }, 'busy', 'scripted'],
        [w => { w.s.holdPending = true; }, 'busy', 'scripted'],
        [w => { w.behavior._walk = { dir: 'in' }; }, 'busy', 'scripted'],
        [w => { w.behavior._walk = { dir: 'in', done: true }; }, 'free', null],
        [w => { w.f.chat = true; }, 'busy', 'chat'],
        [w => { w.f.offstage = true; }, 'offscreen', 'offstage'],
        [w => { w.f.dormant = true; }, 'offscreen', 'dormant']
    ];
    for (const [set, state, why] of rows) {
        const w = world();
        set(w);
        assert.deepEqual(w.pm.stateOf('ana'), { state, why });
        const r = w.pm.start('ana', { owner: 'a' });
        if (state === 'free') assert.equal(r.npcId, 'ana');
        else if (state === 'offscreen') assert.deepEqual(r, { offscreen: true });
        else assert.deepEqual(r, { refused: why });
        assert.equal(w.holds.length, state === 'free' ? 1 : 0, state);
    }
    const w = world();
    assert.deepEqual(w.pm.stateOf('nobody'), { state: 'offscreen', why: 'not-loaded' });
});

test('one moment each; only its own handle ends it; a call has a hang-up tail that can be rung through', () => {
    const w = world();
    const a = w.pm.start('ana', { owner: 'call:x' });
    assert.deepEqual(w.pm.start('ana', { owner: 'mail:1' }), { refused: 'moment' });
    assert.equal(w.pm.end({ ...a }), false, 'a copy is not the handle');
    assert.equal(w.pm.end(null), false);
    assert.equal(w.pm.end(a, 'hungup'), true);
    assert.equal(w.pm.end(a), false);
    assert.equal(w.pm.holds('ana'), true);
    assert.equal(w.pm.isActive('ana'), false);
    assert.equal(w.pm.stateOf('ana').state, 'free');
    const b = w.pm.start('ana', { owner: 'call:x' });
    assert.equal(b.npcId, 'ana');
    assert.equal(w.pm.end(a), false, 'the old handle cannot end the new moment');
    w.pm.end(b, 'hungup');
    w.pm.update(HANG_UP_LINGER_MS - 1);
    assert.equal(w.pm.holds('ana'), true);
    w.pm.update(1);
    assert.equal(w.pm.holds('ana'), false);
    assert.deepEqual(w.holds.at(-1).slice(0, 2), ['ana', false]);
    assert.equal(w.events.at(-1)[0], 'npc_phone_moment_ended:ana');
    assert.equal(w.events.at(-1)[1].reason, 'hungup');
});

test('a timed read ends itself at once; the safety cap counts only with no panel open', () => {
    const w = world();
    w.pm.start('ana', { kind: 'read', ms: 5000, owner: 'm', where: 'pc' });
    assert.deepEqual(w.holds[0], ['ana', true, { kind: 'read', pose: false }]);
    assert.deepEqual(w.pm.bubbles(), [{ npcId: 'ana', picture: 'icon:mail-new' }]);
    w.pm.update(4999);
    assert.equal(w.pm.holds('ana'), true);
    w.pm.update(1);
    assert.equal(w.pm.holds('ana'), false);
    assert.equal(w.events.at(-1)[1].reason, 'done');

    w.pm.start('ana', { owner: 'c' });
    assert.deepEqual(w.pm.bubbles(), [{ npcId: 'ana', picture: 'phone' }]);
    window.MinigameFramework = { currentMinigame: {} };
    w.pm.update(CALL_HOLD_CAP_MS * 2);
    assert.equal(w.pm.holds('ana'), true);
    window.MinigameFramework = null;
    w.pm.update(CALL_NO_PANEL_MS - 1);
    assert.equal(w.pm.holds('ana'), true);
    window.MinigameFramework = { currentMinigame: {} };
    w.pm.update(1);   // a panel opened from the call: the short gap starts again
    window.MinigameFramework = null;
    w.pm.update(CALL_NO_PANEL_MS - 1);
    assert.equal(w.pm.holds('ana'), true);
    w.pm.update(1);
    assert.equal(w.pm.holds('ana'), false);
    assert.equal(w.events.at(-1)[1].reason, 'cap');

    w.pm.start('ana', { kind: 'read', owner: 'm' });
    w.pm.update(CALL_HOLD_CAP_MS - 1);
    assert.equal(w.pm.holds('ana'), true, 'an untimed read has the long cap only');
    w.pm.update(1);
    assert.equal(w.pm.holds('ana'), false);
});

test('ended early with no reason is never "done"; answering stops the ring and keeps the hold', () => {
    const w = world();
    const read = w.pm.start('ana', { kind: 'read', ms: 5000, owner: 'm' });
    w.pm.end(read);
    assert.equal(w.events.at(-1)[1].reason, 'ended');

    const call = w.pm.start('ana', { owner: 'c' });
    let stopped = 0;
    w.pm.active.get('ana').sound = { stop: () => { stopped++; }, destroy: () => {} };
    assert.equal(w.pm.answered({ ...call }), false, 'only the live handle');
    assert.equal(w.pm.answered(call), true);
    assert.equal(stopped, 1);
    assert.equal(w.pm.isActive('ana'), true);
    assert.equal(w.pm.owns(call), true);
    w.pm.end(call);
    assert.equal(w.pm.owns(call), false, 'not in the hang-up tail');
    assert.equal(w.pm.owns(null), false);
});

test('the phone goes to their ear when they answer, not while it rings', () => {
    const w = world();
    const call = w.pm.start('ana', { owner: 'c', ringing: true });
    assert.deepEqual(w.holds, [['ana', true, { kind: 'call', pose: false }]]);
    assert.equal(w.pm.bubbles().length, 1, 'the bubble shows from the first ring');
    w.pm.answered(call);
    assert.deepEqual(w.holds.at(-1), ['ana', true, { kind: 'call', pose: true }]);
    w.pm.end(call);
    w.pm.answered(call);
    assert.equal(w.holds.length, 2, 'never again once hung up');
});

test('needs: ringing keeps their seat and sets no call picture; answering stands them up', () => {
    atSeat(true, (a, s, seat) => {
        quiet(() => a.sys.phoneHold('ana', true, { kind: 'call', pose: false }));
        assert.equal(s.mode, 'frozen');
        assert.equal(s.call, null);
        assert.equal(needsStop(s)?.key, seat);
        quiet(() => a.sys.phoneHold('ana', true, { kind: 'call', pose: true }));
        assert.equal(s.call?.mobile, true);
        quiet(() => a.sys.phoneHold('ana', false));
        assert.equal(s.call, null);
    });
});

test('a scene restart leaves one update listener, not two', () => {
    world();
    window.npcPhoneMoment = null;
    const on = { postupdate: new Set(), shutdown: new Set() };
    const scene = { events: {
        on: (n, f) => on[n].add(f), once: (n, f) => on[n].add(f), off: (n, f) => on[n].delete(f)
    } };
    installNpcPhoneMoment(scene);
    const down = [...on.shutdown]; on.shutdown.clear();
    down.forEach(f => f());
    assert.equal(on.postupdate.size, 0);
    installNpcPhoneMoment(scene);
    assert.equal(on.postupdate.size, 1);
    window.npcPhoneMoment = null;
});

test('released on every interruption, and on scene end', () => {
    const cases = [['ko', w => { w.f.ko = true; }], ['hostile', w => { w.f.hostile = true; }],
        ['gone', w => { w.f.hidden = true; }], ['unloaded', w => { w.f.dormant = true; }],
        ['unloaded', w => { w.sprite.active = false; w.sprite.scene = null; }],
        ['chat', w => { w.f.chat = true; }], ['scripted', w => { w.s.scriptSuspended = true; }],
        ['scripted', w => { w.behavior._walk = { dir: 'out' }; }]];
    for (const [reason, set] of cases) {
        const w = world();
        w.pm.start('ana', { owner: 'c' });
        set(w);
        w.pm.update(16);
        assert.equal(w.pm.holds('ana'), false, reason);
        assert.equal(w.events.at(-1)[1].reason, reason);
        assert.deepEqual(w.holds.at(-1).slice(0, 2), ['ana', false]);
    }
    const w = world();
    w.pm.start('ana', { owner: 'c' });
    w.pm.endAll('scene');
    assert.equal(w.pm.holds('ana'), false);
    assert.deepEqual(w.pm.bubbles(), []);
});

test('buzz: a bubble and no hold; nothing for the gone; a knocked-out body only rings', () => {
    const w = world();
    assert.deepEqual(w.pm.buzz('ana'), { ok: true });
    assert.equal(w.holds.length, 0);
    assert.deepEqual(w.pm.bubbles(), [{ npcId: 'ana', picture: 'phone' }]);
    w.pm.update(BUZZ_BUBBLE_MS);
    assert.deepEqual(w.pm.bubbles(), []);
    w.f.ko = true;
    assert.deepEqual(w.pm.buzz('ana'), { refused: 'ko' });
    assert.deepEqual(w.pm.buzz('ana', { sound: 'phone_ringtone' }), { ok: true });
    assert.deepEqual(w.pm.bubbles(), []);
    w.f.ko = false; w.f.hostile = true;
    assert.deepEqual(w.pm.buzz('ana'), { refused: 'hostile' });
});

test('a buzz during a read or a call leaves their picture alone', () => {
    const w = world();
    w.pm.start('ana', { kind: 'read', ms: 60000, owner: 'm' });
    const before = w.pm.bubbles();
    w.pm.buzz('ana');
    assert.equal(before.length, 1);
    assert.deepEqual(w.pm.bubbles(), before);
});

test('the muffled buzz: filter values, slowed, own channel, effects volume and mute', () => {
    assert.equal(muffledCutoff({ npcRoom: 'a', playerRoom: 'a' }), 900);
    assert.equal(muffledCutoff({ npcRoom: 'a', playerRoom: 'b', openDoor: 0.4 }), 900);
    assert.equal(muffledCutoff({ npcRoom: 'a', playerRoom: 'b', openDoor: 0 }), 450);
    const w = world();
    const made = { played: [] };
    const node = extra => ({ connect() {}, ...extra });
    const ctx = {
        currentTime: 0,
        createBufferSource: () => (made.src = node({ playbackRate: { value: 1 }, start() {}, stop(t) { made.stopAt = t; } })),
        createBiquadFilter: () => (made.filter = node({ frequency: { value: 0 } })),
        createGain: () => (made.gain = node({ gain: { value: 0 } }))
    };
    const scene = { sound: { context: ctx, mute: false, play: k => made.played.push(k) }, cache: { audio: { exists: () => true, get: () => ({ duration: 2.2 }) } } };
    window.player = { x: 10, y: 10 };
    window.currentPlayerRoom = 'office';
    window.soundManager = { volumeSettings: { effects: 0.5 }, masterVolume: 1 };
    w.pm.scene = scene;
    w.pm.buzz('ana');
    assert.equal(made.src.playbackRate.value, 0.8);
    assert.equal(made.filter.type, 'lowpass');
    assert.equal(made.filter.frequency.value, 900);
    assert.ok(Math.abs(made.gain.gain.value - 0.4) < 1e-9, String(made.gain.gain.value));
    assert.equal(made.stopAt, 0.7);
    assert.deepEqual(made.played, [], "never the player's own unfiltered sound");
    const log = w.pm._officeVisuals().playLog.at(-1);
    assert.equal(log.channel, 'buzz');
    assert.equal(log.cutoff, 900);
    made.src = null;
    scene.sound.mute = true;
    w.pm._officeVisuals().limiters.clear();
    w.pm.buzz('ana');
    assert.equal(made.src, null);
});

test('talking with a colleague: no call or read starts, a buzz does, and a running moment is not ended', () => {
    const w = world();
    let partner = 'ben';
    window.npcNeedsSystem._chatPartner = () => partner;
    assert.deepEqual(w.pm.stateOf('ana'), { state: 'busy', why: 'talking' });
    assert.deepEqual(w.pm.start('ana', { owner: 'c' }), { refused: 'talking' });
    assert.deepEqual(w.pm.start('ana', { kind: 'read', ms: 5000, owner: 'm' }), { refused: 'talking' });
    assert.equal(w.holds.length, 0);
    assert.deepEqual(w.pm.buzz('ana'), { ok: true });
    w.f.ko = true;
    assert.equal(w.pm.stateOf('ana').why, 'ko', 'the stronger states come first');
    w.f.ko = false;

    partner = null;
    const call = w.pm.start('ana', { owner: 'c' });
    assert.equal(call.npcId, 'ana');
    partner = 'ben';   // the pair record lasts until the needs system's next tick
    w.pm.update(16);
    assert.equal(w.pm.owns(call), true);
    assert.deepEqual(w.pm.stateOf('ana'), { state: 'busy', why: 'moment' });
    w.pm.end(call);
    assert.equal(w.pm.stateOf('ana').state, 'free', 'the hang-up tail can still be rung through');
});

// ── the real needs system ───────────────────────────────────────────────────

const snapshot = (sys, id) => { const s = sys.states.get(id); return { mode: s.mode, job: s.job && { ...s.job } }; };

function walking() {
    const a = session({ wiring: [] });
    a.manual();
    for (let i = 0; i < 400 && !a.hasWalk('ana'); i++) a.step(1);
    assert.ok(a.hasWalk('ana'), 'ana is walking to the machine');
    return a;
}

test('needs: a walk stops, and is issued again on release with the deadline moved on; nothing saved', () => {
    const a = walking();
    const before = snapshot(a.sys, 'ana');
    const globals = JSON.stringify(a.gs.globalVariables);
    const moves = a.w.calls.moves.length;
    quiet(() => a.sys.phoneHold('ana', true));
    assert.equal(a.st('ana').mode, 'frozen', 'at once, before the next tick');
    assert.deepEqual(a.st('ana').call, { phoneId: null, remainingMs: null });
    assert.equal(wantedPose({ s: a.sys.states.get('ana') }), 'phone');
    a.step(secs(20));
    assert.equal(a.st('ana').mode, 'frozen');
    assert.equal(a.w.calls.moves.length, moves);
    assert.equal(JSON.stringify(a.gs.globalVariables), globals, 'no needs_hold_, nothing saved');
    assert.equal(a.st('ana').scriptSuspended, false);
    quiet(() => a.sys.phoneHold('ana', false));
    a.step(1);
    assert.equal(a.st('ana').mode, before.mode);
    assert.equal(a.st('ana').call, null);
    assert.equal(a.w.calls.moves.length, moves + 1, 'the walk goes on');
    assert.ok(a.sys.states.get('ana').job.deadline >= before.job.deadline + secs(20) * 250);
});

test('needs: use time is what was left; a desk read sets no phone pose', () => {
    const a = walking();
    a.manual(false);
    a.finish('ana');
    for (let i = 0; i < 40 && a.sys.states.get('ana').job?.phase !== 'using'; i++) a.step(1);
    const s = a.sys.states.get('ana');
    assert.equal(s.job.phase, 'using');
    const left = s.job.useUntil - a.sys.clockMs;
    quiet(() => a.sys.phoneHold('ana', true, { kind: 'read', pose: false }));
    assert.equal(s.call, null);
    assert.equal(s.deskRead, true);
    a.step(secs(30));
    quiet(() => a.sys.phoneHold('ana', false));
    a.step(1);
    assert.equal(s.mode, 'job');
    assert.equal(s.deskRead, false);
    // one tick has run since the release
    assert.ok(Math.abs((s.job.useUntil - a.sys.clockMs) - left) <= 250, `${s.job.useUntil - a.sys.clockMs} vs ${left}`);
});

test('needs: a seated person keeps the same seat through the hold and the gap after it', () => {
    const a = walking();
    a.manual(false);
    a.finish('ana');
    for (let i = 0; i < 40 && a.sys.states.get('ana').job?.phase !== 'using'; i++) a.step(1);
    const s = a.sys.states.get('ana');
    const seat = needsStop(s)?.key;
    assert.ok(seat);
    for (const opts of [{ kind: 'read', pose: false }, { kind: 'call' }]) {
        quiet(() => a.sys.phoneHold('ana', true, opts));
        assert.equal(needsStop(s)?.key, seat, 'held');
        quiet(() => a.sys.phoneHold('ana', false));
        assert.equal(s.mode, 'frozen');
        assert.equal(needsStop(s)?.key, seat, 'released, before the next tick');
        a.step(1);
        assert.equal(s.momentHeld, false);
        assert.equal(needsStop(s)?.key, seat, 'carrying on');
    }
});

// ana at a seat, or not, with phone pictures (so a call stands her up)
function atSeat(seated, run) {
    const a = walking();
    a.manual(false);
    a.finish('ana');
    for (let i = 0; i < 40 && a.sys.states.get('ana').job?.phase !== 'using'; i++) a.step(1);
    a.sys.world.npcSeated = id => seated && id === 'ana';
    const poses = window.npcPoses;
    window.npcPoses = { hasPhonePose: () => true };
    try {
        const s = a.sys.states.get('ana');
        const seat = needsStop(s)?.key;
        assert.ok(seat);
        run(a, s, seat);
    } finally { window.npcPoses = poses; }
}

test('needs: a seated person reads their phone in the same seat, with no phone picture', () => {
    atSeat(true, (a, s, seat) => {
        const check = when => {
            assert.equal(needsStop(s)?.key, seat, when);
            assert.equal(wantedPose({ s }), null, when);
        };
        quiet(() => a.sys.phoneHold('ana', true, { kind: 'read', pose: true }));
        assert.equal(s.mode, 'frozen');
        assert.equal(s.deskRead, true, 'keeps still: no swivelling');
        check('at once');
        for (let i = 0; i < secs(5); i++) { a.step(1); check('reading'); }
        quiet(() => a.sys.phoneHold('ana', false));
        check('released, before the next tick');
        a.step(1);
        check('carrying on');
    });
});

test('needs: a standing person reading on their phone has the phone picture', () => {
    atSeat(false, (a, s) => {
        quiet(() => a.sys.phoneHold('ana', true, { kind: 'read', pose: true }));
        assert.equal(wantedPose({ s }), 'phone');
        assert.equal(s.deskRead, false);
    });
});

test('needs: a seated person still stands for a call', () => {
    atSeat(true, (a, s) => {
        quiet(() => a.sys.phoneHold('ana', true, { kind: 'call' }));
        assert.equal(needsStop(s), null);
        assert.equal(wantedPose({ s }), 'phone');
    });
});

test('needs: someone with no moment ticks exactly as before', () => {
    const run = touch => {
        const a = session({ wiring: [] });
        if (touch) quiet(() => { a.sys.phoneHold('ben', true); a.sys.phoneHold('ben', false); });
        a.step(secs(60));
        return JSON.stringify([a.st('ana'), a.w.calls.moves.map(m => ({ ...m, moveId: 0 }))]);
    };
    const plain = run(false);
    const a = session({ wiring: [] });
    quiet(() => a.sys.phoneHold('ben', true));
    a.step(secs(60));
    assert.equal(JSON.stringify([a.st('ana'), a.w.calls.moves.map(m => ({ ...m, moveId: 0 }))]), plain);
    assert.equal(run(true), plain);
});

test('needs: a pair at a cooler is talking for the whole conversation, pauses included, and free after', () => {
    const thirst = () => ({ thirst: { decayPerMin: 1, urgentAt: 50, initial: 20, jitterPct: 0 } });
    const person = x => ({ pos: { x, y: 300 }, rec: { needsHome: { room: 'office', x: x / 32, y: 10 }, needs: thirst() } });
    const cfg = {
        npcs: { ana: person(100), ben: person(164) },
        objects: [{ id: 'cooler', x: 300, y: 100, affordance: { satisfies: 'thirst', restores: 70, useSeconds: 15, capacity: 2, chatter: 'cooler' } }]
    };
    for (const id of ['ana', 'ben']) cfg.npcs[id].rec.id = id;
    const o = makeWorld(cfg);
    o.world.chatterConfig = () => ({ cooler: ['Busy day?'] });
    const sys = new NPCNeedsSystem(o.world, { seed: 1, manualClock: true });
    o.attach(sys);
    sys.registerAll();
    const w = world();
    window.npcNeedsSystem = sys;
    assert.equal(w.pm.stateOf('ana').state, 'free');
    const until = (fn, what) => {
        for (let i = 0; i < 400; i++) { if (fn()) return; quiet(() => sys.step(250)); }
        assert.fail(what);
    };
    until(() => sys.getState('ana').chatPartner === 'ben', 'they never paired');
    let spoke = 0, paused = 0;
    until(() => {
        if (sys.getState('ana').chatPartner !== 'ben') return true;
        assert.deepEqual(w.pm.stateOf('ana'), { state: 'busy', why: 'talking' });
        if (sys.getState('ana').talking || sys.getState('ben').talking) spoke++; else paused++;
        return false;
    }, 'the conversation never ended');
    assert.ok(spoke > 0 && paused > 0, `${spoke} ticks with a line, ${paused} without`);
    assert.equal(w.pm.stateOf('ana').state, 'free');
    // A lone remark has no partner
    sys.states.get('ana').saying = { line: 'Out of paper again.', topic: 'grumble', objectId: 'cooler', until: sys.clockMs + 3000 };
    assert.ok(sys.getState('ana').talking);
    assert.equal(w.pm.stateOf('ana').state, 'free');
});

// Buzz and ring volumes, 6 tiles off (person in the office, player in the hall or beside them)
function heard({ playerRoom = 'hall', door = null, connections = { east: 'office' }, join = false, dark = false } = {}) {
    return ['muffled_buzz', 'phone_ringtone'].map(sound => {
        const w = world();
        Object.assign(window, {
            player: { x: 10, y: 202 }, currentPlayerRoom: playerRoom,
            rooms: { hall: { doorSprites: door ? [{ doorProperties: { connectedRoom: 'office', ...door } }] : [] }, office: { doorSprites: [] } },
            gameScenario: { rooms: { hall: { connections } } },
            outdoorRooms: join ? { joinSideBetween: () => 'east' } : null,
            lightingSystem: dark ? { rooms: new Map([['office', {}]]), roomLevel: () => 0 } : null,
            soundManager: { volumeSettings: { effects: 1 }, masterVolume: 1 }
        });
        w.pm.scene = { sound: { mute: false, play() {} }, cache: { audio: { exists: () => true, get: () => null } } };
        w.pm.buzz('ana', { sound });
        const { volume: v, cutoff } = w.pm._officeVisuals().playLog.at(-1);
        heard.cutoffs = { ...heard.cutoffs, [sound]: cutoff };
        window.gameScenario = window.outdoorRooms = window.lightingSystem = window.soundManager = null;
        return v;
    });
}

test('phone sounds: own room, 14 tiles of reach', () => assert.deepEqual(heard({ playerRoom: 'office' }), [0.457, 0.457]));
test('phone sounds: 0.7 through an open door', () => assert.deepEqual(heard(), [0.32, 0.32]));
test('phone sounds: a shut door as before', () => assert.deepEqual(heard({ door: { open: false } }), [0.08, 0.08]));
test('phone sounds: silent from a room that is not joined', () => assert.deepEqual(heard({ connections: {} }), [0, 0]));
test('phone sounds: 0.7 through an outdoor open join', () => assert.deepEqual(heard({ connections: {}, join: true }), [0.32, 0.32]));
test('phone sounds: darkness does not silence them', () => assert.deepEqual(heard({ dark: true }), [0.32, 0.32]));
test('the muffled buzz: clear through an outdoor open join, dull through a shut door', () => {
    heard({ connections: {}, join: true });
    assert.equal(heard.cutoffs.muffled_buzz, 900);
    heard({ door: { open: false } });
    assert.equal(heard.cutoffs.muffled_buzz, 450);
});
