// Calling somebody away from their desk (systems/call-away.js): every row of the state table, every
// reset, one line only for each request that ends without a trip, and two people at once.
// The needs system and the phone moment are stubs; the dispatcher is the game's own.
// Run with: bin/test-js test/js/call-away.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import NPCEventDispatcher from '../../public/break_escape/js/systems/npc-events.js';
import {
    CallAwaySystem, decide, canCallAway, installCallAway, WAIT_MS, NO_JOB_MS, LOST_RETURN_MS, BUSY_MAIL_MS
} from '../../public/break_escape/js/systems/call-away.js';
import { MailScheduler } from '../../public/break_escape/js/systems/mail-scheduler.js';

const record = (id) => ({ id, roomId: 'office', needsHome: `${id}_pc`, needs: { called_away: {} } });
const state = () => ({
    needs: { called_away: {} }, levels: { called_away: 100 }, job: null,
    atPost: true, scriptSuspended: false, holdPending: false
});

function setup(ids = ['hana']) {
    const dispatcher = new NPCEventDispatcher();
    const lines = [];   // every busy/silent event: one of these is one line to the player
    const events = [];
    dispatcher.on('call_away_*', (data, name) => {
        events.push({ name, ...data });
        if (/_(busy|silent):/.test(name)) lines.push({ name, ...data });
    });
    const states = new Map(ids.map(id => [id, state()]));
    const records = new Map(ids.map(id => [id, record(id)]));
    const world = new Map();
    const moments = new Map();
    const sets = [];
    const needs = {
        states,
        hook: null,
        control(id, { set }) {
            sets.push([id, set.called_away]);
            const s = states.get(id);
            if (s) s.levels.called_away = set.called_away;
            this.hook?.(id, set);
        }
    };
    let now = 1000;
    const sys = new CallAwaySystem().install({
        dispatcher,
        needs: () => needs,
        moment: () => ({ active: moments, worldStateOf: id => world.get(id) || { state: 'free', why: null } }),
        npc: id => records.get(id),
        now: () => now
    });
    const h = {
        sys, dispatcher, states, records, world, moments, sets, needs, lines, events,
        wait(ms) { now += ms; sys.tick(now); },
        names: () => events.map(e => e.name),
        level: (id = 'hana') => states.get(id).levels.called_away,
        /** The needs system takes the job up. */
        walk(id = 'hana') {
            Object.assign(states.get(id), { atPost: false, job: { need: 'called_away', kind: 'use', phase: 'goto_target' } });
        },
        arrive(id = 'hana') {
            h.walk(id);
            states.get(id).job.phase = 'using';
            h.wait(1000);
        },
        goHome(id = 'hana') {
            Object.assign(states.get(id), { job: null, atPost: true });
            states.get(id).levels.called_away = 100;
            dispatcher.emit(`npc_returned_post:${id}`, { npcId: id });
        }
    };
    return h;
}

/** Exactly one line, of this kind. */
function oneLine(h, kind, reason, id = 'hana') {
    assert.equal(h.lines.length, 1, `one line, got ${h.lines.map(l => l.name + ' ' + l.reason)}`);
    assert.equal(h.lines[0].name, `call_away_${kind}:${id}`);
    assert.equal(h.lines[0].reason, reason);
}

// ---- The state table ----

test('decide: every row', () => {
    const free = { state: 'free', why: null };
    const s = state();
    assert.equal(decide(free, { needs: {} }), 'ignore');
    assert.equal(decide(free, null, { record: { id: 'x' } }), 'ignore');
    assert.equal(decide(free, null, { record: { needs: { called_away: {} } } }), 'ignore', 'no needsHome');
    for (const st of ['ko', 'gone', 'hostile']) assert.equal(decide({ state: st, why: null }, s), 'silent', st);
    assert.equal(decide(free, { ...s, scriptSuspended: true }), 'busy');
    assert.equal(decide(free, { ...s, holdPending: true }), 'busy');
    assert.equal(decide({ state: 'busy', why: 'scripted' }, s), 'busy');
    assert.equal(decide(free, s, { trip: { phase: 'going' } }), 'away');
    assert.equal(decide(free, s, { trip: { phase: 'away' } }), 'away');
    assert.equal(decide(free, { ...s, job: { need: 'called_away' } }), 'away');
    assert.equal(decide(free, { ...s, job: { kind: 'visit', visit: { data: { need: 'called_away' } } } }), 'away');
    for (const why of ['chat', 'desk-phone', 'answering']) assert.equal(decide({ state: 'busy', why }, s), 'retry', why);
    for (const why of ['offstage', 'not-loaded', 'dormant']) assert.equal(decide({ state: 'offscreen', why }, s), 'retry', why);
    assert.equal(decide(free, s, { moment: true }), 'retry');
    assert.equal(decide({ state: 'offscreen', why: 'not-loaded' }, null), 'retry', 'a room never loaded: no record at all');
    assert.equal(decide(free, null, { record: record('x') }), 'retry', 'not registered yet');
    assert.equal(decide(free, s), 'start');
    assert.equal(canCallAway(record('x')), true);
    assert.equal(canCallAway({ needs: { called_away: {} } }), false);
});

test('the call_away:<id> event sends them: level 0; started, with via and room, only once they leave', () => {
    const h = setup();
    h.dispatcher.emit('call_away:hana', { via: 'call' });
    assert.deepEqual(h.sets, [['hana', 0]]);
    h.wait(1000);
    assert.deepEqual(h.events, [], 'no job yet: nothing said');
    h.states.get('hana').job = { need: 'called_away', kind: 'use', phase: 'goto_target' };
    h.wait(1000);
    assert.deepEqual(h.events, [], 'a job, still winding up at the desk');
    h.walk();
    h.dispatcher.emit('npc_left_post:hana', { npcId: 'hana', need: 'called_away' });
    h.wait(1000);
    assert.deepEqual(h.events, [{ name: 'call_away_started:hana', npcId: 'hana', via: 'call', reason: null, roomId: 'office' }]);
    assert.equal(h.sys.stateFor('hana').phase, 'going');
});

test('a whole trip: going, away, back, and then callable again', () => {
    const h = setup();
    h.sys.request('hana', { via: 'call' });
    h.arrive();
    assert.equal(h.sys.stateFor('hana').phase, 'away');
    h.goHome();
    assert.deepEqual(h.names(), ['call_away_started:hana', 'call_away_back:hana']);
    assert.equal(h.events[1].via, 'call');
    assert.equal(h.sys.stateFor('hana'), null);
    assert.equal(h.sys.request('hana'), 'start');
});

test('ignored: somebody who can\'t be called says nothing and changes nothing', () => {
    const h = setup();
    h.states.get('hana').needs = {};
    assert.equal(h.sys.request('hana'), 'ignore');
    assert.deepEqual([h.events, h.sets], [[], []]);
});

// ---- One line for each request that ends without a trip ----

for (const st of ['ko', 'gone', 'hostile']) {
    test(`${st}: silent, one line, no_answer, nothing set`, () => {
        const h = setup();
        h.world.set('hana', { state: st, why: null });
        h.sys.request('hana', { via: 'call' });
        h.wait(WAIT_MS * 2);
        oneLine(h, 'silent', 'no_answer');
        assert.deepEqual(h.sets, []);
    });
}

test('held (the live proof\'s failure): called, refused, released, and does NOT leave', () => {
    const h = setup();
    h.states.get('hana').scriptSuspended = true;
    h.sys.request('hana', { via: 'call' });
    oneLine(h, 'busy', 'busy');
    h.states.get('hana').scriptSuspended = false;
    for (let i = 0; i < 200; i++) h.wait(1000);
    assert.deepEqual(h.sets, [], 'her need was never touched');
    assert.equal(h.level(), 100);
    assert.equal(h.sys.stateFor('hana'), null, 'nothing queued');
    assert.equal(h.lines.length, 1);
});

const WHY_STATE = why => ({ state: why === 'offstage' || why === 'not-loaded' || why === 'dormant' ? 'offscreen' : 'busy', why });

for (const why of ['chat', 'desk-phone', 'answering', 'offstage', 'not-loaded', 'dormant']) {
    test(`${why}: waits, and goes on the first tick after it ends`, () => {
        const h = setup();
        h.world.set('hana', WHY_STATE(why));
        h.sys.request('hana', { via: 'call' });
        assert.equal(h.sys.stateFor('hana').phase, 'waiting');
        assert.equal(h.sys.request('hana'), 'retry', 'a second call while waiting adds nothing');
        h.wait(3000);
        assert.deepEqual(h.sets, []);
        h.world.delete('hana');
        h.wait(1000);
        assert.deepEqual(h.sets, [['hana', 0]]);
        assert.equal(h.lines.length, 0);
    });
}

for (const why of ['desk-phone', 'answering', 'offstage', 'not-loaded', 'dormant']) {
    test(`${why} for 20 s: busy once and no trip`, () => {
        const h = setup();
        h.world.set('hana', WHY_STATE(why));
        h.sys.request('hana', { via: 'call' });
        h.wait(WAIT_MS - 1);
        assert.equal(h.lines.length, 0);
        h.wait(1);
        for (let i = 0; i < 100; i++) h.wait(1000);
        oneLine(h, 'busy', 'busy');
        assert.deepEqual(h.sets, []);
    });
}

test('a talk with the player never times out, and its time is not counted', () => {
    const h = setup();
    h.world.set('hana', WHY_STATE('desk-phone'));
    h.sys.request('hana', { via: 'chat' });
    for (let i = 0; i < 15; i++) h.wait(1000);
    h.world.set('hana', WHY_STATE('chat'));
    for (let i = 0; i < 300; i++) h.wait(1000);
    assert.equal(h.lines.length, 0);
    h.world.set('hana', WHY_STATE('desk-phone'));
    for (let i = 0; i < 4; i++) h.wait(1000);
    assert.equal(h.lines.length, 0, '19 s outside the talk');
    h.wait(1000);
    oneLine(h, 'busy', 'busy');
});

test('something final while waiting is answered at once', () => {
    const h = setup();
    h.world.set('hana', WHY_STATE('chat'));
    h.sys.request('hana');
    h.states.get('hana').scriptSuspended = true;
    h.wait(1000);
    oneLine(h, 'busy', 'busy');
    assert.equal(h.sys.stateFor('hana'), null);
});

test('a phone moment of theirs running: waits for it', () => {
    const h = setup();
    h.moments.set('hana', {});
    assert.equal(h.sys.request('hana'), 'retry');
});

test('a person in a room never loaded (no record, no state): one busy line, no trip', () => {
    const h = setup([]);
    h.world.set('zed', { state: 'offscreen', why: 'not-loaded' });
    h.sys.request('zed', { via: 'call' });
    h.wait(WAIT_MS);
    h.wait(WAIT_MS);
    oneLine(h, 'busy', 'busy', 'zed');
    assert.deepEqual(h.sets, []);
});

test('knocked out while waiting is still one line', () => {
    const h = setup();
    h.world.set('hana', { state: 'busy', why: 'chat' });
    h.sys.request('hana');
    h.world.set('hana', { state: 'ko', why: null });
    h.wait(WAIT_MS);
    oneLine(h, 'silent', 'no_answer');
});

for (const phase of ['going', 'away']) {
    test(`already ${phase === 'going' ? 'on the way' : 'away'}: one already_away line, no second trip`, () => {
        const h = setup();
        h.sys.request('hana', { via: 'call' });
        if (phase === 'away') h.arrive();
        else h.walk();
        h.sys.request('hana', { via: 'call' });
        oneLine(h, 'busy', 'already_away');
        assert.equal(h.sets.length, 1);
    });
}

// ---- Resets ----

test('reset() puts the need back and forgets the trip', () => {
    const h = setup();
    h.sys.request('hana');
    h.sys.reset('hana');
    assert.equal(h.level(), 100);
    assert.equal(h.sys.stateFor('hana'), null);
});

const failures = [
    ['parked', h => h.dispatcher.emit('npc_need_parked:hana', { npcId: 'hana', need: 'called_away' })],
    ['job failed', h => h.dispatcher.emit('npc_job_failed:hana', { npcId: 'hana', need: 'called_away' })],
    ['visit dropped', h => h.dispatcher.emit('npc_visit_dropped:hana', { npcId: 'hana', reason: 'no_path', data: { need: 'called_away' } })],
    ['story hold', h => { h.states.get('hana').scriptSuspended = true; h.wait(1000); }],
    ['hold pending', h => { h.states.get('hana').holdPending = true; h.wait(1000); }]
];
for (const [name, fail] of failures) {
    test(`${name} before leaving: reset, one busy line, no_route`, () => {
        const h = setup();
        h.sys.request('hana', { via: 'call' });
        fail(h);
        h.wait(1000);
        oneLine(h, 'busy', 'no_route');
        assert.equal(h.lines[0].via, 'call');
        assert.equal(h.level(), 100);
        assert.equal(h.sys.stateFor('hana'), null);
    });
    test(`${name} on the way: reset, one busy line, turned_back`, () => {
        const h = setup();
        h.sys.request('hana');
        h.walk();
        h.wait(1000);   // seen leaving: started
        fail(h);
        h.wait(1000);
        oneLine(h, 'busy', 'turned_back');
        assert.equal(h.level(), 100);
    });
}

test('called while out eating, the trip fails before they set off: one busy line, no_route', () => {
    const h = setup();
    Object.assign(h.states.get('hana'), { atPost: false, job: { need: 'hunger', kind: 'use', phase: 'using' } });
    h.sys.request('hana', { via: 'call' });
    h.wait(1000);
    h.dispatcher.emit('npc_need_parked:hana', { npcId: 'hana', need: 'called_away' });
    oneLine(h, 'busy', 'no_route');
    assert.deepEqual(h.names(), ['call_away_busy:hana'], 'no started');
});

test('job failed then the visit dropped (the needs system raises both): still one line', () => {
    const h = setup();
    h.sys.request('hana');
    h.dispatcher.emit('npc_job_failed:hana', { npcId: 'hana', need: 'called_away' });
    h.dispatcher.emit('npc_visit_dropped:hana', { npcId: 'hana', reason: 'failed', data: { need: 'called_away' } });
    oneLine(h, 'busy', 'no_route');
});

test('parked inside the control() call itself: one line and no started', () => {
    const h = setup();
    h.needs.hook = (id, set) => {
        if (set.called_away === 0) h.dispatcher.emit(`npc_need_parked:${id}`, { npcId: id, need: 'called_away' });
    };
    h.sys.request('hana');
    assert.deepEqual(h.names(), ['call_away_busy:hana']);
    assert.equal(h.lines[0].reason, 'no_route');
});

test('other needs\' failures, and a visit dropped by a needs reset, leave the trip alone', () => {
    const h = setup();
    h.sys.request('hana');
    h.dispatcher.emit('npc_job_failed:hana', { npcId: 'hana', need: 'coffee' });
    h.dispatcher.emit('npc_need_parked:hana', { npcId: 'hana', need: 'coffee' });
    h.dispatcher.emit('npc_visit_dropped:hana', { npcId: 'hana', reason: 'reset', data: { need: 'called_away' } });
    assert.equal(h.sys.stateFor('hana').phase, 'going');
    assert.equal(h.lines.length, 0);
});

const attacks = [
    ['npc_ko', h => { h.world.set('hana', { state: 'ko' }); h.dispatcher.emit('npc_ko:hana', { npcId: 'hana' }); }],
    ['npc_became_hostile', h => h.dispatcher.emit('npc_became_hostile', { npcId: 'hana' })],
    ['npc_hostile_changed', h => { h.world.set('hana', { state: 'hostile' }); h.dispatcher.emit('npc_hostile_changed', { npcId: 'hana', hostile: true }); }],
    ['hidden (watchdog)', h => { h.world.set('hana', { state: 'gone', why: 'hidden' }); h.wait(1000); }]
];
for (const [name, attack] of attacks) {
    test(`${name} before started: reset, one silent line`, () => {
        const h = setup();
        h.sys.request('hana');
        attack(h);
        h.wait(1000);
        oneLine(h, 'silent', 'no_answer');
        assert.equal(h.level(), 100);
        assert.equal(h.sys.stateFor('hana'), null);
    });
    for (const when of ['on the way', 'after arriving']) {
        test(`${name} ${when} (started sent): the trip is cleared with no line`, () => {
            const h = setup();
            h.sys.request('hana');
            if (when === 'after arriving') h.arrive();
            else { h.walk(); h.wait(1000); }
            attack(h);
            h.wait(1000);
            assert.deepEqual(h.names(), ['call_away_started:hana']);
            assert.equal(h.level(), 100);
            assert.equal(h.sys.stateFor('hana'), null);
        });
    }
}

test('the needs state vanishing forgets the trip, so the next call is not "already out"', () => {
    const h = setup();
    h.sys.request('hana');
    h.arrive();
    const kept = h.states.get('hana');
    h.states.delete('hana');
    h.wait(1000);
    assert.equal(h.sys.stateFor('hana'), null);
    assert.equal(h.lines.length, 0);
    h.states.set('hana', Object.assign(kept, { job: null, atPost: true }));
    assert.equal(h.sys.request('hana'), 'start');
});

test('the needs state vanishing before started is one busy line', () => {
    const h = setup();
    h.sys.request('hana');
    h.states.delete('hana');
    h.wait(1000);
    oneLine(h, 'busy', 'no_route');
});

test('a visit superseded (somebody else opened the room) leaves the trip alone', () => {
    const h = setup();
    h.sys.request('hana');
    h.dispatcher.emit('npc_visit_dropped:hana', { npcId: 'hana', reason: 'superseded', data: { need: 'called_away' } });
    assert.equal(h.sys.stateFor('hana').phase, 'going');
    assert.equal(h.lines.length, 0);
});

test('installed in the game: the needs system\'s clock, so nothing times out while the world is stopped', () => {
    const states = new Map([['hana', state()]]);
    const dispatcher = new NPCEventDispatcher();
    const events = [];
    dispatcher.on('call_away_*', (d, name) => events.push(name));
    const needs = { states, clockMs: 5000, control: (id, c) => { states.get(id).levels.called_away = c.set.called_away; } };
    const w = { eventDispatcher: dispatcher, npcNeedsSystem: needs, npcManager: { getNPC: () => record('hana') } };
    const sys = installCallAway(w);
    sys.request('hana');
    // wall time passes (tick's argument), the world's clock does not
    for (let i = 1; i <= 300; i++) sys.tick(Date.now() + i * 1000);
    assert.equal(sys.stateFor('hana').phase, 'going');
    assert.deepEqual(events, []);
    needs.clockMs += 1000;
    sys.tick();
    needs.clockMs += NO_JOB_MS;
    sys.tick();
    assert.deepEqual(events, ['call_away_busy:hana']);
});

test('a call raised before the needs system is up waits for it', () => {
    const dispatcher = new NPCEventDispatcher();
    const sets = [];
    const w = { eventDispatcher: dispatcher, npcManager: { getNPC: () => record('hana') } };
    const sys = installCallAway(w);
    dispatcher.emit('call_away:hana', { via: 'call' });
    assert.equal(sys.stateFor('hana').phase, 'waiting');
    w.npcNeedsSystem = { states: new Map([['hana', state()]]), clockMs: 250, control: (id, c) => sets.push(c.set.called_away) };
    sys.tick();
    assert.deepEqual(sets, [0]);
});

test('watchdog: 60 s with no job for the need is no_route', () => {
    const h = setup();
    h.sys.request('hana');
    h.wait(1000);
    h.wait(NO_JOB_MS - 1);
    assert.equal(h.lines.length, 0);
    h.wait(1);
    oneLine(h, 'busy', 'no_route');
    assert.equal(h.level(), 100);
});

test('watchdog: a job for the need, or a visit to open its room, stops the clock', () => {
    const h = setup();
    h.sys.request('hana');
    h.states.get('hana').job = { kind: 'visit', visit: { data: { need: 'called_away' } }, phase: 'using' };
    h.wait(NO_JOB_MS * 2);
    assert.equal(h.sys.stateFor('hana').phase, 'going', 'opening the door is not arriving');
    assert.equal(h.lines.length, 0);
});

test('watchdog: the need filled by something else before a job started is a failed trip', () => {
    const h = setup();
    h.sys.request('hana');
    h.states.get('hana').levels.called_away = 80;
    h.wait(1000);
    oneLine(h, 'busy', 'no_route');
});

test('a missed return event: back once they are seen at their desk with no job', () => {
    const h = setup();
    h.sys.request('hana');
    h.arrive();
    h.states.get('hana').levels.called_away = 100;
    Object.assign(h.states.get('hana'), { job: null, atPost: true });
    h.wait(1000);
    assert.deepEqual(h.names(), ['call_away_started:hana', 'call_away_back:hana']);
});

test('a return that never comes: the trip is forgotten, so nobody is "already out" for good', () => {
    const h = setup();
    h.sys.request('hana');
    h.arrive();
    h.states.get('hana').job = null;
    h.wait(1000);
    assert.equal(h.sys.stateFor('hana').phase, 'away');
    h.wait(LOST_RETURN_MS);
    assert.equal(h.sys.stateFor('hana'), null);
});

test('a talk on the walk back does not count towards giving up on the return', () => {
    const h = setup();
    h.sys.request('hana');
    h.arrive();
    h.states.get('hana').job = null;
    h.wait(1000);
    h.world.set('hana', { state: 'busy', why: 'chat' });
    for (let i = 0; i < 130; i++) h.wait(1000);
    h.world.delete('hana');
    h.wait(1000);
    h.goHome();
    assert.deepEqual(h.names(), ['call_away_started:hana', 'call_away_back:hana']);
});

test('installing again (a new game) keeps no trip and no second set of listeners', () => {
    const h = setup();
    h.sys.request('hana');
    h.sys.install(h.sys.env);
    assert.equal(h.sys.stateFor('hana'), null);
    h.sets.length = 0;
    h.dispatcher.emit('call_away:hana', {});
    assert.equal(h.sets.length, 1);
    assert.equal(h.sys.stateFor('hana').via, 'event');
});

// ---- Two people ----

test('two people at once keep separate trips, lines and returns', () => {
    const h = setup(['hana', 'colin']);
    h.sys.request('hana', { via: 'call' });
    h.sys.request('colin', { via: 'chat' });
    h.walk('hana');
    h.walk('colin');
    h.world.set('colin', { state: 'ko' });
    h.dispatcher.emit('npc_ko:colin', { npcId: 'colin' });
    oneLine(h, 'silent', 'no_answer', 'colin');
    assert.equal(h.sys.stateFor('hana').phase, 'going');
    h.arrive('hana');
    h.goHome('hana');
    assert.equal(h.events.at(-1).name, 'call_away_back:hana');
    assert.equal(h.events.at(-1).via, 'call');
    assert.equal(h.lines.length, 1);
});

// The walk can stop before npc_ko (npc-needs.js drops the job of somebody hostile): the world state decides
for (const st of ['ko', 'gone', 'hostile']) {
    for (const [event, data] of [['npc_job_failed', { need: 'called_away' }], ['npc_visit_dropped', { data: { need: 'called_away' }, reason: 'unavailable' }]]) {
        test(`${st}, then ${event}: nothing after started, one silent before it`, () => {
            const fail = h => { h.world.set('hana', { state: st }); h.dispatcher.emit(`${event}:hana`, { npcId: 'hana', ...data }); };
            const after = setup();
            after.sys.request('hana', { via: 'call' });
            after.walk();
            after.dispatcher.emit('npc_left_post:hana', { npcId: 'hana' });
            fail(after);
            assert.deepEqual(after.lines, []);
            assert.equal(after.sys.stateFor('hana'), null);
            const before = setup();
            before.sys.request('hana', { via: 'call' });
            fail(before);
            oneLine(before, 'silent', 'no_answer');
        });
    }
}

// ---- The email route: a landed marked ask, once the reply job is done ----

const BUSY = "Can't get away just now, sorry.";
const SOCIAL = {
    templates: { ask_visit: { id: 'ask_visit', part: 'ask', callAway: true }, ask_open: { id: 'ask_open', part: 'ask' } },
    phishTargets: [{ id: 'hana_mail', inRoom: 'hana', address: 'hana@example.test', replies: { busy: BUSY } }]
};

function mailSetup() {
    const h = setup();
    let clock = 5000;
    const scenario = { social: SOCIAL };
    const mail = new MailScheduler({ now: () => clock, scenario, writeGlobal: () => {} });
    mail.active = true;
    mail.onEvent((event, data) => h.dispatcher.emit(event, data));
    h.sys.env.mail = () => mail;
    h.sys.env.scenario = () => scenario;
    const send = (id, { ask = 'ask_visit', landed = true } = {}) => mail.addMessage('box', {
        id, folder: 'sent', fromAccount: 'box', thread: 'hana_mail:box', targetId: 'hana_mail',
        subject: 'Hello', templates: { ask }, body: 'x', landed
    });
    const reply = (msgId, text = 'OK') => mail.scheduleTextJob({ targetId: 'hana_mail', accountId: 'box', msgId, text, delayMs: 0 });
    const deliver = () => { clock += BUSY_MAIL_MS; mail.tick(clock); };
    const busyMails = () => mail.state.mailboxes.box.messages.filter(m => m.folder === 'inbox' && m.body === BUSY);
    return Object.assign(h, { mail, send, reply, deliver, busyMails });
}

test('email: a landed marked send calls them once the reply job is done', () => {
    for (const kind of ['text', 'ink']) {
        const h = mailSetup();
        h.send('s1');
        if (kind === 'text') h.reply('s1');
        else { h.mail.registerKind('ink', () => true); h.mail.addJob({ kind: 'ink', msgId: 's1' }, 0); }
        assert.equal(h.sys.stateFor('hana'), null, 'nothing before they have read it');
        h.deliver();
        assert.equal(h.sys.stateFor('hana').via, 'email', kind);
        assert.deepEqual(h.sets, [['hana', 0]]);
        h.deliver();
        assert.equal(h.busyMails().length, 0, 'they went: no busy mail');
    }
});

test('email: an unopened, refused or unmarked send starts nothing', () => {
    for (const over of [{ landed: false }, { landed: null }, { ask: 'ask_open' }]) {
        const h = mailSetup();
        h.send('s1', over);
        h.reply('s1', '');
        h.deliver();
        assert.equal(h.sys.stateFor('hana'), null);
        assert.deepEqual(h.sets, []);
        assert.equal(h.lines.length, 0);
    }
});

test('email: busy sends replies.busy back once, and a replayed job adds nothing', () => {
    const h = mailSetup();
    h.world.set('hana', { state: 'busy', why: 'scripted' });
    h.send('s1');
    h.reply('s1');
    h.deliver();
    oneLine(h, 'busy', 'busy');
    assert.equal(h.lines[0].via, 'email');
    h.reply('s1');      // replayed while the busy mail is still pending
    h.deliver();
    h.reply('s1');      // and again with it in the saved mail
    h.deliver();
    h.deliver();
    assert.equal(h.busyMails().length, 1);
    assert.equal(h.busyMails()[0].subject, 'Re: Hello');
    assert.equal(h.lines.length, 1);

    // A later send is its own question
    h.send('s2');
    h.reply('s2');
    h.deliver();
    h.deliver();
    assert.equal(h.busyMails().length, 2);
});

test('email: the 20 s wait and a stopped trip are answered by mail too', () => {
    const waited = mailSetup();
    waited.world.set('hana', { state: 'busy', why: 'desk-phone' });
    waited.send('s1');
    waited.reply('s1');
    waited.deliver();
    assert.equal(waited.busyMails().length, 0);
    waited.wait(1000);
    waited.wait(WAIT_MS);
    waited.deliver();
    assert.equal(waited.busyMails().length, 1);

    const stopped = mailSetup();
    stopped.send('s1');
    stopped.reply('s1');
    stopped.deliver();
    stopped.dispatcher.emit('npc_job_failed:hana', { npcId: 'hana', need: 'called_away' });
    stopped.deliver();
    oneLine(stopped, 'busy', 'no_route');
    assert.equal(stopped.busyMails().length, 1);
});

test('email: no answer sends no mail, and a phone request busy sends none either', () => {
    const h = mailSetup();
    h.world.set('hana', { state: 'ko', why: null });
    h.send('s1');
    h.reply('s1');
    h.deliver();
    h.deliver();
    oneLine(h, 'silent', 'no_answer');
    assert.equal(h.busyMails().length, 0);

    const p = mailSetup();
    p.world.set('hana', { state: 'busy', why: 'scripted' });
    p.send('s1');
    p.sys.request('hana', { via: 'phone', msgId: 's1' });
    p.deliver();
    assert.equal(p.busyMails().length, 0);
});

test('email: a second send while the first busy mail is on its way gets its own answer', () => {
    for (const stillBusy of [true, false]) {
        const h = mailSetup();
        h.world.set('hana', { state: 'busy', why: 'scripted' });
        h.send('s1');
        h.reply('s1');
        h.deliver();                 // busy mail 1 queued
        if (!stillBusy) h.world.delete('hana');
        h.send('s2');
        h.reply('s2');
        h.deliver();                 // busy mail 1 lands after send 2, then reply 2
        h.deliver();
        assert.equal(h.busyMails().length, stillBusy ? 2 : 1);
        assert.equal(h.sys.stateFor('hana')?.msgId ?? null, stillBusy ? null : 's2');
    }
});

test('email: an account whose mailbox id differs from its id is answered every time', () => {
    const h = mailSetup();
    const send = (id) => h.mail.addMessage('agnes_box', {
        id, folder: 'sent', fromAccount: 'acct', targetId: 'hana_mail', templates: { ask: 'ask_visit' }, body: 'x', landed: true
    });
    const reply = (msgId) => h.mail.scheduleTextJob({ targetId: 'hana_mail', accountId: 'acct', msgId, text: 'OK', delayMs: 0 });
    h.world.set('hana', { state: 'busy', why: 'scripted' });
    send('s1');
    reply('s1');
    h.deliver();
    h.deliver();
    h.world.delete('hana');
    send('s2');
    reply('s2');
    h.deliver();
    assert.equal(h.sys.stateFor('hana').msgId, 's2');
});

test('email: the busy mail has one id per send, which a reload keeps', () => {
    let h = mailSetup();
    const reload = () => {
        const saved = JSON.parse(JSON.stringify(h.mail.exportMailState()));
        const next = mailSetup();
        next.mail.restore(saved);
        next.world.set('hana', { state: 'busy', why: 'scripted' });
        return next;
    };
    h.world.set('hana', { state: 'busy', why: 'scripted' });
    h.send('s1');
    h.reply('s1');
    h.deliver();

    h = reload();                    // with the busy mail still pending
    assert.equal(h.mail.state.jobs.find(j => j.text === BUSY).messageId, 'busy_s1');
    h.reply('s1');
    h.deliver();
    h.deliver();
    assert.equal(h.busyMails().length, 1);
    assert.equal(h.busyMails()[0].id, 'busy_s1');
    assert.equal(h.lines.length, 0, 'the replay asks nothing');

    h = reload();                    // with it in the saved mail
    h.reply('s1');
    h.deliver();
    h.deliver();
    assert.equal(h.busyMails().length, 1);
    h.send('s2');
    h.reply('s2');
    h.deliver();
    h.deliver();
    assert.equal(h.busyMails().length, 2);
});

test('email: delivering the same busy mail twice adds one copy', () => {
    const h = mailSetup();
    const job = { targetId: 'hana_mail', accountId: 'box', msgId: 's1', text: BUSY, delayMs: 0, messageId: 'busy_s1' };
    h.mail.scheduleTextJob(job);
    h.mail.scheduleTextJob(job);
    h.deliver();
    h.mail.scheduleTextJob(job);
    h.deliver();
    assert.equal(h.busyMails().length, 1);
    assert.equal(h.mail.state.jobs.length, 0);
});

const HELD = { state: 'busy', why: 'desk-phone' };
const vias = (h, kind = 'busy') => h.lines.filter(l => l.name.startsWith(`call_away_${kind}:`)).map(l => l.via);
const mailIds = (h) => h.busyMails().map(m => m.id).sort();
/** Make the requests in order while they can't go yet: 'phone', or a send id for an email. */
function queue(requests) {
    const h = mailSetup();
    h.world.set('hana', HELD);
    for (const r of requests) {
        if (r === 'phone') h.sys.request('hana', { via: 'phone' });
        else { h.send(r); h.reply(r); h.deliver(); }
    }
    return h;
}

test('a request joining a waiting one: busy answers each email, and the event once per phone or talk', () => {
    for (const [requests, events, mails] of [
        [['phone', 's1'], ['phone'], ['busy_s1']],
        [['s1', 's2'], ['email'], ['busy_s1', 'busy_s2']],
        [['s1', 'phone'], ['email', 'phone'], ['busy_s1']],
        [['phone', 'phone', 's1'], ['phone'], ['busy_s1']]
    ]) {
        const h = queue(requests);
        assert.equal(h.lines.length, 0);
        h.wait(1000);
        h.wait(WAIT_MS);
        h.deliver();
        h.deliver();
        assert.deepEqual(vias(h), events, String(requests));
        assert.deepEqual(mailIds(h), mails, String(requests));
    }
});

test('a request joining a waiting one: nothing more is said when they go', () => {
    const h = queue(['phone', 's1']);
    h.world.delete('hana');
    h.wait(1000);
    h.walk();
    h.wait(1000);
    h.deliver();
    assert.deepEqual(h.sets, [['hana', 0]]);
    assert.equal(h.lines.length, 0);
    assert.equal(h.busyMails().length, 0);
    assert.deepEqual(h.names(), ['call_away_started:hana']);
    // The trip then fails on the way: the email that joined still hears back
    h.dispatcher.emit('npc_job_failed:hana', { npcId: 'hana', need: 'called_away' });
    h.deliver();
    assert.deepEqual(vias(h), ['phone']);
    assert.deepEqual(mailIds(h), ['busy_s1']);
});

test('a request joining a waiting one: knocked out sends no mail, and a joined phone call still hears', () => {
    for (const [requests, events] of [[['phone', 's1'], ['phone']], [['s1', 'phone'], ['email', 'phone']]]) {
        const h = queue(requests);
        h.world.set('hana', { state: 'ko', why: null });
        h.wait(1000);
        h.deliver();
        h.deliver();
        assert.deepEqual(vias(h, 'silent'), events, String(requests));
        assert.equal(h.busyMails().length, 0);
    }
});

test('email: a finished chaser of a marked send asks nothing', () => {
    const h = mailSetup();
    h.send('s1');
    h.mail.addJob({ kind: 'text', targetId: 'hana_mail', accountId: 'box', msgId: 's1', text: 'Well?', chaser: true }, 0);
    h.deliver();
    assert.equal(h.mail.state.jobs.length, 0, 'the chaser went');
    assert.equal(h.sys.stateFor('hana'), null);
    assert.deepEqual(h.sets, []);
});

test('email: a reply replayed while the busy mail is still on its way raises nothing', () => {
    const h = mailSetup();
    h.world.set('hana', { state: 'busy', why: 'scripted' });
    h.send('s1');
    h.reply('s1');
    h.deliver();                 // busy mail queued, due in BUSY_MAIL_MS
    h.reply('s1');               // due at once, so it finishes first
    h.mail.tick(h.mail.now());
    assert.equal(h.busyMails().length, 0, 'the busy mail is still pending');
    assert.equal(h.lines.length, 1);
});
