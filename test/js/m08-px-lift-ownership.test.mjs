// m08 PX lift: who owns the move between phases (PX_LIFT_BUILD.md, "ownership rule").
// The record on screen writes ns_next and walks out; only its npc_left moves ns_move.
// Real NPCManager and dispatcher with the rendered scenario's mappings; the walk module is a
// stub that records calls, so the test says when an NPC arrives or has left.
// Run with: node test/js/m08-px-lift-ownership.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function render() {
    const erb = process.env.M08_SCENARIO || join(root, 'scenarios/m08_the_mole/scenario.json.erb');
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      d, _ = render_erb_to_json(${JSON.stringify(erb)}, {}, include_rendered: true)
      puts JSON.generate(d)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const scenario = skip ? null : render();

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
const NPCManager = (await import(pathToFileURL(join(js, 'systems/npc-manager.js')))).default;
const Dispatcher = (await import(pathToFileURL(join(js, 'systems/npc-events.js')))).default;

const IDS = ['receptionist_ai', 'nightshade_lobby', 'nightshade_clearout', 'agent_nightshade', 'agent_0x99_person'];
const records = () => IDS.map(id => Object.values(scenario.rooms).flatMap(r => r.npcs || []).find(n => n.id === id));

// One game, or one page load of it when `saved` carries the globals and visibility of the last.
function world(globals = {}, saved = null) {
    mock.timers.reset();
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
    const g = saved ? { ...saved.g } : { ...structuredClone(scenario.globalVariables), ...globals };
    window.gameState = { globalVariables: g, npcVisibility: saved ? { ...saved.vis } : {} };
    window.eventDispatcher = new Dispatcher();
    const walks = [], barks = [], chats = [], hints = [];
    const m = new NPCManager(window.eventDispatcher, null);
    const show = (id, v) => m.recordNpcVisibility(id, v);
    // As npc-walk.js: a walk-in already running is left alone; on an NPC restored visible by a
    // reload, arriveIfPresent reports the arrival at once (how 'already').
    const walkingIn = new Set();
    window.npcBehaviorManager = {
        walkNPCIn(id, opts = {}) {
            walks.push(`in:${id}`);
            if (walkingIn.has(id)) return;
            // initiallyHidden is the sprite's business, so an NPC with no record yet is not on screen.
            if (m.getNPC(id).isVisible ?? !m.getNPC(id).behavior?.initiallyHidden) { if (opts.arriveIfPresent) emit(`npc_arrived:${id}`, { npcId: id, walk: 'in', how: 'already' }); return; }
            walkingIn.add(id);
            show(id, true);
        },
        walkNPCOut(id) { walks.push(`out:${id}`); walkingIn.delete(id); show(id, false); },
        cancelWalk: () => null,
        setNPCVisible: show,
    };
    window.applyActions = (actions) => actions.forEach(a => a.type === 'hint' && hints.push(a.message));
    window.MinigameFramework = { currentMinigame: null, startMinigame: (type, _c, p) => chats.push(p?.npcId) };
    m.barkSystem = { showBark: (b) => barks.push(b.message ?? b.text), answersInView: () => false };
    if (saved) m.restoreNpcVisibility(saved.vis); // as game.js, before the NPCs register
    for (const r of records()) m.registerNPC(structuredClone(r));
    const emit = (name, data = {}) => {
        if (name.startsWith('npc_arrived:')) walkingIn.delete(name.slice('npc_arrived:'.length));
        window.eventDispatcher.emit(name, data);
    };
    const set = (k, value) => { const oldValue = g[k]; g[k] = value; emit(`global_variable_changed:${k}`, { name: k, value, oldValue }); };
    const tick = (ms) => { for (let t = 0; t < ms; t += 100) mock.timers.tick(100); };
    const enter = (roomId) => { emit('room_entered', { roomId }); emit(`room_entered:${roomId}`, { roomId }); };
    const save = () => ({ g: { ...g }, vis: m.exportNpcVisibility() });
    const shown = (id) => m.getNPC(id).isVisible !== false;
    return { g, m, walks, barks, chats, hints, emit, set, tick, enter, save, shown, count: w => walks.filter(x => x === w).length };
}

// Clock known and audit read; the player steps into a room that starts the move, then the lobby.
function started(extra = {}) {
    const w = world({ found_timeline: true, clock_known: true, found_badge_audit: true, ...extra });
    w.enter('operations_floor');
    assert.equal(w.g.ns_move, 'lobby');
    return w;
}
const BENCH_IN = 'in:agent_nightshade';

for (const [name, extra, next] of [
    ['(c) something already out of the locker', { found_go_bag: true }, 'done'],
    ['(a) nothing taken', {}, 'locker'],
    ['named', { mole_identified: true }, 'done'],
]) {
    test(`L1/L4: beat ${name}: the phase moves only once the lobby record has gone`, { skip }, () => {
        const w = started(extra);
        w.emit('npc_left:agent_nightshade');
        w.enter('main_lobby');
        w.emit('npc_arrived:nightshade_lobby');
        w.tick(9000);
        assert.equal(w.count('out:nightshade_lobby'), 1, 'he walks out once');
        assert.equal(w.g.ns_move, 'lobby', 'still his phase while he is on screen');
        assert.equal(w.count('in:nightshade_clearout'), 0);
        assert.equal(w.count(BENCH_IN), 0);
        const insBefore = w.count('in:nightshade_lobby');
        w.enter('operations_floor');
        w.enter('main_lobby');
        w.tick(9000);
        assert.equal(w.count('in:nightshade_lobby'), insBefore, 'nothing turns him back');
        assert.equal(w.count('out:nightshade_lobby'), 1);
        w.emit('npc_left:nightshade_lobby');
        w.tick(9000);
        assert.equal(w.g.ns_move, next);
        if (next === 'locker') assert.equal(w.count('in:nightshade_clearout'), 1);
        if (name === 'named') assert.deepEqual(w.barks.filter(b => b === 'I know the way.'), ['I know the way.']);
    });
}

test('M2: nothing fires at an empty desk; arriving with the player there fires it, once', { skip }, () => {
    const w = started();
    w.enter('main_lobby');
    w.tick(20000);
    assert.equal(w.count('out:nightshade_lobby'), 0);
    assert.deepEqual(w.barks, []);
    w.emit('npc_arrived:nightshade_lobby');
    w.tick(5000);
    assert.equal(w.count('out:nightshade_lobby'), 1);
    assert.deepEqual(w.barks, ['Agent, your door log for tonight is being read. From this desk.']);
    w.enter('main_lobby');
    w.tick(9000);
    assert.equal(w.barks.length, 1, 'ATHENA says it once');
});

test('M2: a reload with him at the desk still gets its beat', { skip }, () => {
    const a = started();
    a.emit('npc_arrived:nightshade_lobby'); // player elsewhere: no beat yet
    assert.equal(a.count('out:nightshade_lobby'), 0);
    const b = world({}, a.save());
    b.emit('game_loaded');
    b.enter('main_lobby');
    b.tick(9000);
    assert.equal(b.count('out:nightshade_lobby'), 1);
});

test('a reload in the middle of the walk-in reports the arrival, and the beat fires once', { skip }, () => {
    const a = started();
    a.emit('npc_left:agent_nightshade'); // the lobby walk-in starts
    assert.equal(a.count('in:nightshade_lobby'), 1);
    assert.equal(a.g.ns_at_desk, false);
    const b = world({}, a.save());
    b.emit('game_loaded');
    assert.equal(b.g.ns_at_desk, true);
    b.enter('main_lobby');
    b.tick(9000);
    assert.equal(b.count('out:nightshade_lobby'), 1);
    assert.equal(b.barks.length, 1);
});

test('a KO in the lobby never shows him again at a bench loaded later', { skip }, () => {
    const w = started();
    w.emit('npc_left:agent_nightshade');
    w.enter('main_lobby');
    w.set('nightshade_ko', true);
    assert.equal(w.g.ns_move, 'done');
    const lab = world({}, { g: w.save().g, vis: {} }); // the lab registers for the first time
    lab.enter('cryptography_lab');
    lab.tick(9000);
    assert.equal(lab.shown('agent_nightshade'), false);
});

for (const [when, ms] of [['before the chat opens', 0], ['with the chat dropped', 2000]]) {
    test(`named in the locker phase ${when}: the clear-out copy leaves before he is back at the bench`, { skip }, () => {
        const w = atLocker();
        w.enter('break_room');
        w.tick(ms);
        assert.equal(w.g.clearout_met, true);
        w.set('mole_identified', true);
        assert.equal(w.g.ns_move, 'done');
        assert.equal(w.shown('nightshade_clearout'), false);
        assert.ok(w.count('out:nightshade_clearout') >= 1, 'he walks, he does not blink out');
        assert.equal(w.count(BENCH_IN), 0);
        w.tick(9000);
        assert.ok(w.count(BENCH_IN) >= 1);
        assert.equal(w.chats.length, ms ? 1 : 0);
    });
}

test('named after the clear-out choice: the walk already under way is not asked for again', { skip }, () => {
    const w = atLocker();
    w.enter('break_room');
    w.tick(2000);
    w.emit('conversation_closed:nightshade_clearout', { npcId: 'nightshade_clearout' });
    w.set('mole_identified', true);
    assert.equal(w.count('out:nightshade_clearout'), 1);
});

test('ownership backstops: a reload mid walk-out, or a KO, still ends the phase', { skip }, () => {
    for (const [extra, next] of [[{}, 'locker'], [{ found_go_bag: true }, 'done']]) {
        const a = started(extra);
        a.enter('main_lobby');
        a.emit('npc_arrived:nightshade_lobby');
        a.tick(5000);
        assert.equal(a.g.ns_next, next);
        const b = world({}, a.save());
        b.enter('main_lobby');
        b.emit('game_loaded');
        assert.equal(b.g.ns_move, next);
        assert.equal(b.count('in:nightshade_lobby'), 0, 'no second walk-in');
    }
    const w = started();
    w.set('nightshade_ko', true);
    assert.equal(w.g.ns_move, 'done');
});

// Plays the move to the clear-out, the player arriving in the break room before or after him.
function atLocker(arrives = true) {
    const w = started();
    w.enter('main_lobby');
    w.emit('npc_arrived:nightshade_lobby');
    w.tick(5000);
    w.emit('npc_left:nightshade_lobby');
    assert.equal(w.g.ns_move, 'locker');
    if (arrives) w.emit('npc_arrived:nightshade_clearout', { npcId: 'nightshade_clearout' }); // the player still in the lobby
    return w;
}

test('the locker chat opens whichever of the two gets there first', { skip }, () => {
    const first = atLocker();
    first.enter('break_room');
    first.tick(2000);
    assert.deepEqual(first.chats, ['nightshade_clearout']);

    const late = atLocker();
    late.g.ns_move = 'lobby'; // he is still walking when the player gets to the break room
    late.enter('break_room');
    late.tick(2000);
    assert.deepEqual(late.chats, []);
    late.set('ns_move', 'locker');
    late.tick(3000);
    assert.deepEqual(late.chats, [], 'not while he is still walking in');
    late.emit('npc_arrived:nightshade_clearout');
    assert.deepEqual(late.chats, [], 'he is seen at the locker first');
    late.tick(2000);
    assert.deepEqual(late.chats, ['nightshade_clearout']);
});

test('a player who gets to the break room during his walk-in sees him reach the locker before the chat', { skip }, () => {
    const w = atLocker(false);
    w.enter('break_room');
    w.tick(5000);
    assert.deepEqual(w.chats, []);
    w.emit('npc_arrived:nightshade_clearout');
    w.tick(2000);
    assert.deepEqual(w.chats, ['nightshade_clearout']);
    // A reload cut the walk-in short: he is restored at the locker and the chat still opens.
    const b = world({}, atLocker(false).save());
    b.enter('break_room');
    b.tick(2000);
    assert.deepEqual(b.chats, ['nightshade_clearout']);
});

test('stepping out and straight back in still opens the locker chat, once', { skip }, () => {
    const w = atLocker();
    w.enter('break_room');
    w.tick(500);
    w.enter('operations_floor');
    w.tick(1500);
    assert.deepEqual(w.chats, []);
    w.enter('break_room');
    w.tick(4000);
    assert.deepEqual(w.chats, ['nightshade_clearout']);
});

test('clear-out closed without choosing: the cost is said, and done waits for him to leave (m2, L1)', { skip }, () => {
    const w = atLocker();
    w.enter('break_room');
    w.tick(2000);
    w.emit('conversation_closed:nightshade_clearout', { npcId: 'nightshade_clearout' });
    assert.equal(w.g.clearout_outcome, 'let');
    assert.equal(w.g.ns_move, 'locker', 'he is still walking out');
    assert.equal(w.hints.length, 1);
    w.tick(9000);
    assert.equal(w.count(BENCH_IN), 0);
    w.emit('npc_left:nightshade_clearout');
    w.tick(7000);
    assert.equal(w.g.ns_move, 'done');
    assert.ok(w.count(BENCH_IN) >= 1); // two twins ask; the walk module ignores the second
});

test('M1: after a KO or hostile move to done, a late chat cannot write "let", and the desk and locker copies hide', { skip }, () => {
    const w = atLocker();
    w.set('nightshade_hostile', true);
    assert.equal(w.g.ns_move, 'done');
    w.emit('conversation_closed:nightshade_clearout', { npcId: 'nightshade_clearout' });
    assert.equal(w.g.clearout_outcome, '');
    w.g.nightshade_hostile = false; // the reset after a player death
    for (const [room, id] of [['main_lobby', 'nightshade_lobby'], ['break_room', 'nightshade_clearout']]) {
        w.m.recordNpcVisibility(id, true);
        w.enter(room);
        assert.equal(w.shown(id), false, id);
    }
});

test('decision A: the reload hold lasts until a room that is not the lobby, and nothing is tidied during it', { skip }, () => {
    const a = atLocker();
    const b = world({}, a.save());
    b.emit('game_loaded');
    assert.equal(b.g.ns_tidy_hold, true);
    b.enter('main_lobby');
    b.tick(20000);
    assert.equal(b.g.ns_tidy_hold, true);
    assert.equal(b.g.nightshade_tidied, false);
    b.enter('director_office');
    assert.equal(b.g.ns_tidy_hold, false);
});

test('decision B: the lobby walk-in waits for the bench copy, and a stuck flag is recovered', { skip }, () => {
    const w = started();
    assert.equal(w.g.ns_bench_walking, true);
    w.enter('main_lobby');
    w.tick(9000);
    assert.equal(w.count('in:nightshade_lobby'), 0, 'he is still crossing the lab');
    w.emit('npc_left:agent_nightshade');
    assert.equal(w.count('in:nightshade_lobby'), 1);
    assert.equal(w.g.ns_bench_walking, false);

    const a = started(); // npc_left never comes
    const b = world({}, a.save());
    b.enter('main_lobby');
    b.emit('game_loaded');
    assert.equal(b.g.ns_bench_walking, false);
    assert.equal(b.count('in:nightshade_lobby'), 1);

    const k = started();
    k.set('nightshade_ko', true);
    assert.equal(k.g.ns_bench_walking, false);
});

test('m1 and L2: who a room shows when it is first loaded', { skip }, () => {
    const at = (globals) => world(globals);
    assert.equal(at({ ns_move: 'locker' }).shown('agent_0x99_person'), false);
    assert.equal(at({ ns_move: 'done' }).shown('agent_0x99_person'), true);
    // named and in the suite: the bench stays empty; done without the suite: he is at it
    const w = started();
    w.set('mole_identified', true);
    w.set('all_flags_submitted', true);
    assert.equal(w.g.ns_move, 'done');
    assert.equal(world({}, { g: w.save().g, vis: {} }).shown('agent_nightshade'), false);
    const v = atLocker();
    v.set('mole_identified', true);
    assert.equal(world({}, { g: v.save().g, vis: {} }).shown('agent_nightshade'), true);
});

test('handover: the bench copy that reached the desk on camera is replaced there at once', { skip }, () => {
    const w = started();
    w.enter('main_lobby');
    w.tick(3000);
    w.emit('npc_left:agent_nightshade', { npcId: 'agent_nightshade', how: 'handover' });
    assert.equal(w.shown('nightshade_lobby'), true);
    assert.equal(w.count('in:nightshade_lobby'), 0, 'no second walk-in');
    assert.equal(w.g.ns_at_desk, true);
    assert.equal(w.g.ns_bench_walking, false);
    w.tick(5000);
    assert.equal(w.count('out:nightshade_lobby'), 1, 'his beat runs');
    assert.equal(w.barks.length, 1);
});

test('handover: the bench walk ends on the lobby copy\'s own tile, and only while the lobby phase stands', { skip }, () => {
    const [bench, lobby] = ['agent_nightshade', 'nightshade_lobby'].map(id => records().find(r => r.id === id));
    const out = bench.eventMappings.map(m => m.walkOut).find(o => o?.endInView);
    assert.deepEqual(out.to, { room: 'main_lobby', ...lobby.position });
    const w = started();
    assert.equal(w.m.callConditionHolds(out.endInView), true);
    w.g.ns_move = 'done';
    assert.equal(w.m.callConditionHolds(out.endInView), false);
});

test('N6: HaX texts where he went, once, and not to a player already there or when she could not', { skip }, () => {
    const hax = Object.values(scenario.rooms).flatMap(r => [...(r.npcs || []), ...(r.phoneNPCs || [])]).concat(scenario.phoneNPCs || [], scenario.npcs || []).find(n => n.id === 'agent_0x99');
    const sent = (globals) => {
        const w = world({ ns_move: 'lobby', ...globals });
        const texts = [];
        w.m.scheduleTimedMessage = (t) => texts.push(t);
        w.m.registerNPC(structuredClone(hax));
        w.set('ns_move', 'locker');
        w.tick(6000);
        w.set('ns_move', 'lobby');
        w.set('ns_move', 'locker');
        return texts.filter(t => /Watch Nightshade\. He just asked me for the break room/.test(t.text ?? t.message));
    };
    const [one, ...rest] = sent({});
    assert.ok(one);
    assert.equal(rest.length, 0);
    assert.equal(one.skipIfGlobal, 'ns_locker_over');
    for (const g of ['ns_in_break_room', 'mole_identified', 'hax_ko', 'hax_hostile']) assert.equal(sent({ [g]: true }).length, 0, g);
});

test('N6: the locker text arrives on time, and one still queued when the phase ends is dropped', { skip }, () => {
    const hax = Object.values(scenario.rooms).flatMap(r => [...(r.npcs || []), ...(r.phoneNPCs || [])]).concat(scenario.phoneNPCs || [], scenario.npcs || []).find(n => n.id === 'agent_0x99');
    const run = (during) => {
        const w = world({ ns_move: 'lobby', clock_known: true, found_badge_audit: true });
        w.m.registerNPC(structuredClone(hax));
        w.m.gameStartTime = Date.now();
        w.set('ns_move', 'locker');
        const queued = w.m.timedMessages.find(t => /Watch Nightshade\. He just asked me for the break room/.test(t.text));
        assert.ok(queued, 'queued');
        during(w);
        w.tick(4000);
        w.m._checkTimedMessages();
        assert.equal(queued.delivered, true, 'no longer queued');
        return w.barks.filter(b => /Watch Nightshade\. He just asked me for the break room/.test(b)).length;
    };
    assert.equal(run(() => {}), 1);
    assert.equal(run(w => { w.enter('break_room'); w.emit('npc_arrived:nightshade_clearout'); }), 0);
    assert.equal(run(w => w.set('mole_identified', true)), 0);
});

test('N6: the phase-over latch is set however the phase ends: met, named, or tidied', { skip }, () => {
    const at = () => { const w = world({ ns_move: 'locker', ns_next: 'locker', found_badge_audit: true, clock_known: true }); assert.ok(!w.g.ns_locker_over); return w; };
    const met = at(); met.enter('break_room'); met.emit('npc_arrived:nightshade_clearout'); met.tick(1000);
    assert.equal(met.g.clearout_met, true);
    assert.equal(met.g.ns_locker_over, true);
    const named = at(); named.set('mole_identified', true); named.tick(1000);
    assert.equal(named.g.ns_move, 'done');
    assert.equal(named.g.ns_locker_over, true);
    const tidied = at(); tidied.enter('operations_floor'); tidied.tick(16000);
    assert.equal(tidied.g.nightshade_tidied, true);
    assert.equal(tidied.g.ns_locker_over, true);
});
