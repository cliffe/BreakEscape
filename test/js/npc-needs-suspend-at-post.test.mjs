// TIDE-S5F: needs "suspend_at_post" holds an NPC at its post. At the post it is "suspend"; away, the job is
// dropped, the NPC walks home choosing nothing on the way and is held on arrival. The hold is saved
// (needs_hold_<id>) as soon as it is asked for, so a reload holds the NPC where it spawns (its post).
// Driven like npc-needs-restore-suspend: the real NPCManager registers the mappings on a dispatcher, the real
// NPCNeedsSystem is the controller (npc_returned_post and other needs emits reach the dispatcher too), and a
// reload is a fresh manager and needs system over the saved triggers + globals. Walks home finish only when the
// test says so (finish), so "on the way" is a real state.
// The lodge wiring (eh_lodge, ded_l_secretary) is copied in NEW; OLD is the S5E wiring it replaced, used to
// show the two faults.
// Run with: node test/js/npc-needs-suspend-at-post.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { session as baseSession, awayAtMachine, secs, needsHoldGlobal } from './fixtures/needs-hold-session.mjs';

const IN = 'globalVars.tide_deep_in && !globalVars.tide_deep_clear';
const base = { onceOnly: false, cooldown: 0 };
// The lodge's eight entries for Siobhan, in order (index kept): [0] the hold, [1] [2] [4] [6] spare (false).
const NEW = [
    { ...base, eventPattern: 'global_variable_changed:tide_deep_in', condition: IN, needs: 'suspend_at_post' },
    { ...base, eventPattern: 'global_variable_changed:tide_deep_in', condition: 'false', needs: 'resume' },
    { ...base, eventPattern: 'npc_returned_post:ana', condition: 'false', needs: 'suspend' },
    { ...base, eventPattern: 'game_loaded', fireOnlyWhenLoaded: true, condition: IN, needs: 'suspend_at_post' },
    { ...base, eventPattern: 'game_loaded', fireOnlyWhenLoaded: true, condition: 'false', needs: 'resume' },
    { ...base, eventPattern: 'room_entered:open_plan', condition: IN, needs: 'suspend_at_post' },
    { ...base, eventPattern: 'room_entered:open_plan', condition: 'false', needs: 'resume' },
    { ...base, eventPattern: 'global_variable_changed:tide_deep_clear', condition: 'globalVars.tide_deep_clear', needs: 'resume' }
];
const AWAY = `${IN} && globalVars.lodge_away_ana`;
const OLD = [
    { ...base, eventPattern: 'global_variable_changed:tide_deep_in', condition: IN, needs: 'suspend' },
    { ...base, eventPattern: 'global_variable_changed:tide_deep_in', condition: AWAY, needs: 'resume' },
    { ...base, eventPattern: 'npc_returned_post:ana', condition: IN, needs: 'suspend' },
    { ...base, eventPattern: 'game_loaded', fireOnlyWhenLoaded: true, condition: IN, needs: 'suspend' },
    { ...base, eventPattern: 'game_loaded', fireOnlyWhenLoaded: true, condition: AWAY, needs: 'resume' },
    { ...base, eventPattern: 'room_entered:open_plan', condition: IN, needs: 'suspend' },
    { ...base, eventPattern: 'room_entered:open_plan', condition: AWAY, needs: 'resume' },
    { ...base, eventPattern: 'global_variable_changed:tide_deep_clear', condition: 'globalVars.tide_deep_clear', needs: 'resume' }
];

const session = (o = {}) => baseSession({ wiring: NEW, ...o });

test('at her post: held at once, as "suspend", and saved', () => {
    const a = session({ hunger: { ana: 90 } });
    a.step(2);
    assert.equal(a.st('ana').atPost, true);
    a.say('tide_deep_in');
    assert.equal(a.held('ana'), true);
    assert.equal(a.st('ana').holdPending, false);
    assert.equal(a.saved('ana'), true);
    const from = a.logLen();
    a.step(secs(5));
    assert.deepEqual(a.evs('ana', from).filter(e => e === 'job_start'), [], 'nothing starts while held');
});

test('away: job dropped, walks home, held on arrival (and saved from the start)', () => {
    const a = session();
    awayAtMachine(a);
    a.say('tide_deep_in');
    const s = a.st('ana');
    assert.equal(s.holdPending, true);
    assert.equal(s.scriptSuspended, false, 'not held yet');
    assert.equal(s.job, null, 'the snack job is dropped');
    assert.equal(s.mode, 'returning');
    assert.equal(a.saved('ana'), true, 'saved when asked for');
    assert.ok(a.hasWalk('ana'), 'walking home');
    a.step(4);
    assert.equal(a.held('ana'), false);
    a.finish('ana');
    a.step(1);
    assert.equal(a.held('ana'), true);
    assert.equal(a.st('ana').atPost, true);
    assert.equal(a.st('ana').holdPending, false);
    assert.ok(a.sys.getLog().some(e => e.npc === 'ana' && e.ev === 'suspended' && e.reason === 'at_post'));
});

test('away with a pressing need: no new job starts on the way (fault 1; the old wiring starts one)', () => {
    for (const wiring of [OLD, NEW]) {
        const a = session({ wiring });
        awayAtMachine(a);
        a.say('lodge_away_ana', true);          // the lodge's npc_left_post trigger
        a.say('tide_deep_in');
        a.st('ana').levels.hunger = 5;          // still starving on the way home
        const from = a.logLen();
        a.step(secs(10));
        const started = a.evs('ana', from).filter(e => e === 'job_start').length;
        if (wiring === OLD) assert.ok(started > 0, 'old wiring: she picks a new job before getting home');
        else {
            assert.equal(started, 0, 'new wiring: nothing starts');
            assert.equal(a.st('ana').mode, 'returning');
            a.finish('ana'); a.step(1);
            assert.equal(a.held('ana'), true);
            a.step(secs(10));
            assert.equal(a.st('ana').job, null, 'held at her desk, starving or not');
        }
    }
});

test('a visit command and a phone-style job offered on the way do not start; the visit waits', () => {
    const a = session();
    awayAtMachine(a);
    a.say('tide_deep_in');
    assert.equal(a.sys.control('ana', { visit: { objectId: 'ben_desk' } }), true, 'queued');
    a.step(secs(3));
    assert.equal(a.st('ana').job, null, 'the visit did not start on the way');
    // The backstop: a direct job start (a colleague phone answer takes this route) is refused
    a.sys._startJob(a.st('ana'), { kind: 'use', need: null, targetId: 'snack_machine', phoneCall: { total: 1000 } });
    assert.equal(a.st('ana').job, null);
    assert.ok(a.evs('ana').includes('job_held'));
    assert.equal(a.sys._ownerCanAnswer(a.st('ana')), false, 'no own-desk-phone answer while pending');
    a.finish('ana'); a.step(1);
    assert.equal(a.held('ana'), true);
    assert.equal(a.st('ana').visits.length, 1, 'the visit is still queued, for after the resume');
});

test('a rerouted walk stays pending; a walk that finally gives up holds her where it stopped', () => {
    const a = session();
    awayAtMachine(a);
    a.say('tide_deep_in');
    // She never moves: the return watch re-routes, backs off, abandons and re-plans, then gives up for good
    const n = a.w.until(a.sys, () => a.held('ana'), 6000);
    assert.equal(a.held('ana'), true, `held after ${n} ticks`);
    const evs = a.evs('ana');
    assert.ok(evs.includes('return_resumed'), 're-routed first');
    assert.ok(evs.includes('return_abandoned'));
    assert.equal(a.sys.getLog().filter(e => e.npc === 'ana' && e.ev === 'suspended').at(-1).reason, 'stuck');
    assert.equal(evs.filter(e => e === 'job_start').length, 1, 'only the original snack job ever started');
    assert.equal(a.st('ana').holdPending, false);
    assert.equal(a.saved('ana'), true);
});

test('a conversation on the way only pauses the walk; she is held at her desk afterwards', () => {
    const a = session();
    awayAtMachine(a);
    a.say('tide_deep_in');
    a.w.setChat('ana');
    a.step(4);
    assert.equal(a.st('ana').mode, 'frozen');
    assert.equal(a.held('ana'), false);
    a.w.setChat(null);
    a.step(1);
    assert.equal(a.st('ana').mode, 'returning');
    assert.equal(a.st('ana').holdPending, true);
    a.finish('ana'); a.step(1);
    assert.equal(a.held('ana'), true);
    assert.equal(a.st('ana').atPost, true);
});

test('asked during a conversation: the walk home starts when it ends', () => {
    const a = session();
    awayAtMachine(a);
    a.w.setChat('ana');
    a.step(1);
    assert.equal(a.st('ana').mode, 'frozen');
    a.say('tide_deep_in');
    assert.equal(a.st('ana').job, null);
    a.w.setChat(null);
    a.step(1);
    assert.equal(a.st('ana').mode, 'returning');
    a.finish('ana'); a.step(1);
    assert.equal(a.held('ana'), true);
});

test('a knock-out on the way: blocked while down, then home and held (not held where she fell)', () => {
    const a = session();
    awayAtMachine(a);
    a.say('tide_deep_in');
    a.status.ana = { ko: true };
    a.step(4);
    assert.equal(a.sys.states.get('ana').blocked, true, 'blocked while down (getState does not carry blocked)');
    assert.equal(a.held('ana'), false, 'not held where she fell');
    assert.equal(a.st('ana').holdPending, true);
    a.status.ana = {};
    a.step(1);
    assert.equal(a.st('ana').mode, 'returning');
    a.finish('ana'); a.step(1);
    assert.equal(a.held('ana'), true);
    assert.equal(a.st('ana').atPost, true);
});

test('reload mid-walk: held where she spawns (her desk); reload at her post: held', () => {
    const a = session();
    awayAtMachine(a);
    a.say('tide_deep_in');
    const b = session({ saved: a.save() });
    assert.equal(b.held('ana'), true, 'held from register (the saved hold)');
    assert.equal(b.st('ana').atPost, true);
    b.event('game_loaded');
    b.step(secs(5));
    assert.equal(b.held('ana'), true);
    assert.equal(b.st('ana').job, null);
    // at her post
    a.activate(); a.finish('ana'); a.step(1);
    const c = session({ saved: a.save() });
    assert.equal(c.held('ana'), true);
    c.say('tide_deep_clear');
    assert.equal(c.held('ana'), false);
    assert.equal(c.saved('ana'), false);
});

test('fault 2: a stale away flag after a reload resumes her under the old wiring; the new one holds her', () => {
    const globals = { tide_deep_in: true, lodge_away_ana: true };
    const old = session({ wiring: OLD, saved: { triggers: {}, globals }, hunger: { ana: 90 } });
    old.event('game_loaded');
    assert.equal(old.held('ana'), false, 'old: suspended then resumed at her post; npc_returned_post never comes');
    const neu = session({ wiring: NEW, saved: { triggers: {}, globals }, hunger: { ana: 90 } });
    neu.event('game_loaded');
    assert.equal(neu.held('ana'), true);
});

test('resume while pending: the hold is dropped and she carries on normally', () => {
    const a = session();
    awayAtMachine(a);
    a.say('tide_deep_in');
    a.say('tide_deep_clear');
    assert.equal(a.st('ana').holdPending, false);
    assert.equal(a.saved('ana'), false);
    assert.equal(a.st('ana').mode, 'returning', 'still on her way home');
    // Still hungry (urgent): she chooses on the arrival tick itself, so count from before it
    const from = a.logLen();
    a.finish('ana'); a.step(1);
    assert.equal(a.held('ana'), false, 'not held on arrival');
    assert.ok(a.evs('ana', from).includes('returned_post'));
    assert.ok(a.evs('ana', from).includes('job_start'), 'chooses again');
    assert.equal(a.st('ana').job?.targetId, 'snack_machine');
});

test('resume after the hold: free, walks home, saved flag cleared', () => {
    const a = session();
    awayAtMachine(a);
    a.say('tide_deep_in');
    a.finish('ana'); a.step(1);
    assert.equal(a.held('ana'), true);
    a.say('tide_deep_clear');
    assert.equal(a.held('ana'), false);
    assert.equal(a.saved('ana'), false);
});

test('a plain "suspend" while pending holds her where she is; already held: stays put, hold saved', () => {
    const a = session();
    awayAtMachine(a);
    a.say('tide_deep_in');
    a.sys.control('ana', 'suspend');
    assert.equal(a.held('ana'), true);
    assert.equal(a.st('ana').holdPending, false);
    assert.equal(a.st('ana').atPost, false, 'held where she stands');
    // Already held by something else: suspend_at_post leaves her there, saved
    const b = session();
    awayAtMachine(b);
    b.sys.control('ana', 'suspend', { walks: true });   // a walking suspend: not saved
    assert.equal(b.saved('ana'), false);
    b.say('tide_deep_in');
    assert.equal(b.held('ana'), true);
    assert.equal(b.st('ana').holdPending, false);
    assert.equal(b.st('ana').atPost, false);
    assert.equal(b.saved('ana'), true);
    assert.equal(b.sys.getLog().filter(e => e.npc === 'ana' && e.ev === 'suspended').at(-1).reason, 'already');
});

test('room_entered while pending re-asks harmlessly; while held it changes nothing', () => {
    const a = session();
    awayAtMachine(a);
    a.say('tide_deep_in');
    a.event('room_entered:open_plan');
    assert.equal(a.st('ana').holdPending, true);
    assert.equal(a.held('ana'), false, 'not held away from her desk');
    a.finish('ana'); a.step(1);
    assert.equal(a.held('ana'), true);
    a.event('room_entered:open_plan');
    assert.equal(a.held('ana'), true);
});

test('NPCs without the command run as before (same decisions with or without ana\'s hold)', () => {
    const run = (ask) => {
        const a = session({ hunger: { ana: 90, ben: 40, cara: 45 } });
        a.step(secs(2));
        if (ask) a.say('tide_deep_in');
        a.step(secs(30));
        assert.equal(a.st('ben').holdPending, false);
        assert.equal(a.saved('ben'), false);
        return a.sys.getLog().filter(e => e.npc === 'ben' || e.npc === 'cara').map(e => `${e.t}:${e.npc}:${e.ev}:${e.target || ''}`);
    };
    assert.deepEqual(run(true), run(false));
});

test('a scripted walk while pending ends the pending hold; "resume" then really resumes', () => {
    const a = session();
    awayAtMachine(a);
    a.say('tide_deep_in');
    a.sys.onExternalMove('ana', 'patrol');
    assert.equal(a.st('ana').holdPending, false);
    assert.equal(a.held('ana'), true);
    a.say('tide_deep_clear');
    assert.equal(a.held('ana'), false);
    assert.equal(a.st('ana').mode, 'returning');
    assert.equal(a.saved('ana'), false);
});

test('a plain "suspend" while pending cancels the walk home', () => {
    const a = session();
    awayAtMachine(a);
    a.say('tide_deep_in');
    const cancelled = [];
    const cancelMove = a.w.world.cancelMove;
    a.w.world.cancelMove = id => { cancelled.push(id); return cancelMove(id); };
    a.sys.control('ana', 'suspend');
    assert.deepEqual(cancelled, ['ana']);
});

test('"resume" before her room has loaded clears the saved hold', () => {
    const a = session({ saved: { triggers: {}, globals: { [needsHoldGlobal('ana')]: true } } });
    a.sys.states.delete('ana');             // not registered yet
    assert.equal(a.sys.control('ana', 'resume'), false);
    assert.equal(a.saved('ana'), false);
    a.sys.register('ana');
    assert.equal(a.held('ana'), false);
});
