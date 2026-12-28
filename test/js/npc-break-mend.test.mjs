// Break and mend (BRIEF_ENGINE1 A, NPC_NEEDS_SYSTEM 5.13): affordance.breakable. State is the
// engine-owned global <id>_spoiled. Spoiled: no new picks (except one try per spoiling), users stop
// at once (their reaction is the one try), queuers turn back, walkers finish the walk, find it spoiled, say triedLine (or show the
// need's picture) and choose again. A named mender is sent after afterSeconds and spends `seconds`
// there; a mender who is unavailable leaves it spoiled and is retried. Without the block nothing changes.
// Run with: bin/test-js test/js/npc-break-mend.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    NPCNeedsSystem, NEEDS_TICK_MS, requiredGlobalsHold, TURN_BACK, breakableOf, mendersOf, spoilGlobal, MEND_RETRY_MS, MEND_FAIL_WAIT_MS
} from '../../public/break_escape/js/systems/npc-needs.js';
import { makeWorld } from './fixtures/needs-stub-world.mjs';

const T = 32;
const coffee = (initial = 90) => ({ caffeine: { decayPerMin: 1, urgentAt: 50, initial } });
const BREAK = { triedLine: "Ugh, the coffee's ruined.", mend: { by: 'dan', seconds: 5, afterSeconds: 10 } };
const officeMachine = (breakable = BREAK) => ({ id: 'office_coffee', x: 300, y: 100, affordance: { satisfies: 'caffeine', restores: 70, useSeconds: 10, ...(breakable ? { breakable } : {}) } });
const kitchenMachine = (capacity = 1) => ({ id: 'kitchen_coffee', x: 900, y: 100, affordance: { satisfies: 'caffeine', restores: 70, useSeconds: 10, capacity } });

function office(npcs, { objects = [officeMachine(), kitchenMachine()], globals = {}, hears = () => ({ overheard: true, distance: 50 }), unavailable = new Set() } = {}) {
    const cfg = { npcs: {}, objects };
    for (const [id, n] of Object.entries(npcs)) {
        const pos = n.pos || { x: 100, y: 500 };
        cfg.npcs[id] = { pos, rec: { id, needsHome: { room: 'office', x: pos.x / T, y: pos.y / T }, ...n.rec } };
    }
    const w = makeWorld({ ...cfg, arrive: false });
    let sys = null;
    w.world.globalHolds = cond => requiredGlobalsHold(cond, globals);
    w.world.getGlobal = name => globals[name];
    // As the live adapter: the write emits global_variable_changed, which calls onGlobalChanged
    w.world.setGlobal = (name, v) => { globals[name] = v; w.calls.globals[name] = v; sys?.onGlobalChanged(name); };
    w.world.playerHears = hears;
    w.world.playerProximity = () => ({ nearby: false, distance: null });
    w.world.npcStatus = id => (unavailable.has(id) ? { ko: true } : {});
    sys = new NPCNeedsSystem(w.world, { seed: 5, manualClock: true });
    const realAvail = sys.isAvailable.bind(sys);
    sys.isAvailable = id => !unavailable.has(id) && realAvail(id);
    w.attach(sys);
    sys.registerAll();
    const evs = ev => sys.getLog().filter(e => e.ev === ev);
    const emitted = p => w.calls.emits.filter(e => e.name.startsWith(p));
    const want = (id, level = 10) => sys.control(id, { set: { caffeine: level } });
    const ticks = n => { for (let i = 0; i < n; i++) sys.tick(); };
    const arriveNow = (id) => { const d = sys.states.get(id).job.dest; w.pos[id].x = d.x; w.pos[id].y = d.y; sys.onArrived(id, 'needs'); };
    // A mapping's setGlobal: write, then global_variable_changed
    const set = (v) => { globals.office_coffee_spoiled = v; sys.onGlobalChanged('office_coffee_spoiled'); };
    return { w, sys, evs, emitted, want, ticks, arriveNow, set, globals, unavailable };
}

test('pure helpers: breakableOf, mendersOf, spoilGlobal, the spoiled turn-back rule', () => {
    assert.equal(breakableOf({ affordance: { satisfies: 'x' } }), null);
    assert.equal(breakableOf({ affordance: { breakable: [] } }), null);
    assert.deepEqual(breakableOf({ affordance: { breakable: { mend: { by: 'never' } } } }), { mend: { by: 'never' } });
    assert.deepEqual(mendersOf({ mend: { by: 'dan' } }), { npcs: ['dan'], player: false });
    assert.deepEqual(mendersOf({ mend: { by: ['dan', 'sue', 'player'] } }), { npcs: ['dan', 'sue'], player: true });
    assert.deepEqual(mendersOf({ mend: { by: 'never' } }), { npcs: [], player: false });
    assert.deepEqual(mendersOf({}), { npcs: [], player: false });
    assert.equal(spoilGlobal('kettle'), 'kettle_spoiled');
    assert.deepEqual({ ...TURN_BACK.spoiled }, { mindChanged: false, grumble: false, fallback: true, parks: true });
});

test('spoiled: no new pick once someone has tried; the kitchen is taken', () => {
    const o = office({ tom: { rec: { needs: coffee() } } }, { globals: { office_coffee_spoiled: true } });
    o.want('tom');
    o.ticks(1);
    assert.equal(o.sys.getState('tom').job.targetId, 'kitchen_coffee', 'spoiled before load (a reload): no try, closed at once');
    assert.equal(o.emitted('object_spoiled:').length, 0, 'a reload is quiet');
});

test('spoiled with nobody on the way: the next pick walks there once, finds it spoiled, says triedLine, picks the kitchen', () => {
    // Two places at the kitchen machine: sue's claim must not leave tom without a next source
    const o = office({ tom: { rec: { needs: coffee() } }, sue: { rec: { needs: coffee() }, pos: { x: 120, y: 500 } } },
        { objects: [officeMachine(), kitchenMachine(2)] });
    o.set(true);
    assert.deepEqual(o.emitted('object_spoiled:').map(e => e.data), [{ objectId: 'office_coffee', by: 'script' }]);
    o.want('tom');
    o.ticks(1);
    assert.equal(o.sys.getState('tom').job.targetId, 'office_coffee', 'the one try');
    o.want('sue');
    o.ticks(1);
    assert.equal(o.sys.getState('sue').job.targetId, 'kitchen_coffee', 'only one try per spoiling');
    o.arriveNow('tom');
    o.ticks(1);
    assert.deepEqual(o.emitted('object_spoil_tried:').map(e => e.data), [{ objectId: 'office_coffee', npcId: 'tom' }]);
    assert.equal(o.sys.getState('tom').talking?.line, "Ugh, the coffee's ruined.");
    assert.deepEqual(o.evs('turned_back').map(e => [e.npc, e.reason]), [['tom', 'spoiled']]);
    assert.equal(o.sys.getState('tom').job.targetId, 'kitchen_coffee', 'chooses again');
});

test('no triedLine: the need picture shows instead', () => {
    const o = office({ tom: { rec: { needs: coffee() } } }, { objects: [officeMachine({ mend: { by: 'never' } }), kitchenMachine()] });
    o.want('tom');
    o.ticks(1);
    o.set(true);
    o.arriveNow('tom');
    o.ticks(1);
    assert.equal(o.sys.getState('tom').talking?.picture, 'caffeine');
});

test('a walker on the way finishes the walk; a user stops at once with no npc_used, reacts, and that is the one try', () => {
    const o = office({ tom: { rec: { needs: coffee() } } });
    o.want('tom');
    o.ticks(1);
    o.set(true);
    assert.equal(o.sys.getState('tom').job.targetId, 'office_coffee', 'still walking');
    o.arriveNow('tom');
    o.ticks(1);
    assert.equal(o.evs('spoil_tried').length, 1);
    // A user
    const u = office({ tom: { rec: { needs: coffee() } } });
    u.want('tom');
    u.ticks(1);
    u.arriveNow('tom');
    u.ticks(1);
    assert.equal(u.sys.getState('tom').job.phase, 'using');
    u.set(true);
    assert.equal(u.sys.getState('tom').job?.targetId, 'kitchen_coffee', 'stopped, and chooses again');
    assert.equal(u.evs('use_spoiled').length, 1);
    assert.equal(u.sys.getState('tom').talking?.line, "Ugh, the coffee's ruined.", 'the reaction');
    assert.deepEqual(u.emitted('object_spoil_tried:').map(e => e.data), [{ objectId: 'office_coffee', npcId: 'tom' }]);
    assert.equal(u.emitted('npc_used:office_coffee').length, 0, 'no npc_used for the spoiled machine');
    u.want('tom');
    u.ticks(Math.ceil(20000 / NEEDS_TICK_MS));
    assert.equal(u.evs('spoil_tried').length, 1, 'the reaction was the one try: no second walk to it');
});

test('the mender walks there after afterSeconds, emits object_mending, mends; parked needs wake', () => {
    const o = office({ tom: { rec: { needs: coffee() } }, dan: { rec: { needs: coffee(100) }, pos: { x: 600, y: 500 } } }, { objects: [officeMachine()] });
    o.set(true);
    o.ticks(Math.ceil(9000 / NEEDS_TICK_MS));
    assert.equal(o.sys.states.get('dan').visits.length + (o.sys.states.get('dan').job ? 1 : 0), 0, 'not before afterSeconds');
    o.ticks(Math.ceil(2000 / NEEDS_TICK_MS));
    assert.equal(o.sys.states.get('dan').job?.visit?.kind, 'mend');
    o.arriveNow('dan');
    o.ticks(1);
    assert.deepEqual(o.emitted('object_mending:').map(e => e.data), [{ objectId: 'office_coffee', npcId: 'dan' }]);
    o.ticks(Math.ceil(6000 / NEEDS_TICK_MS));
    assert.equal(o.globals.office_coffee_spoiled, false);
    assert.deepEqual(o.emitted('object_mended:').map(e => e.data), [{ objectId: 'office_coffee', by: 'dan' }]);
    o.want('tom');
    o.ticks(1);
    assert.equal(o.sys.getState('tom').job.targetId, 'office_coffee', 'usable again');
});

test('a knocked-out mender: nothing hangs, it stays spoiled, and is retried when back', () => {
    const o = office({ dan: { rec: { needs: coffee(100) }, pos: { x: 600, y: 500 } } }, { objects: [officeMachine()] });
    o.unavailable.add('dan');
    o.set(true);
    o.ticks(Math.ceil(12000 / NEEDS_TICK_MS));
    assert.equal(o.sys.states.get('dan').visits.length, 0);
    assert.equal(o.globals.office_coffee_spoiled, true);
    o.unavailable.delete('dan');
    o.ticks(Math.ceil(MEND_RETRY_MS / NEEDS_TICK_MS) + 2);
    assert.equal(o.sys.states.get('dan').job?.visit?.kind, 'mend', 'retried');
});

test('mend by player or never: no NPC is sent; a mapping mends (by script)', () => {
    const o = office({ dan: { rec: { needs: coffee(100) } } }, { objects: [officeMachine({ mend: { by: 'player', label: 'Rinse', result: 'Clean.' } })] });
    o.set(true);
    o.ticks(Math.ceil(80000 / NEEDS_TICK_MS));
    assert.equal(o.sys.states.get('dan').visits.length, 0);
    o.set(false);
    assert.deepEqual(o.emitted('object_mended:').map(e => e.data), [{ objectId: 'office_coffee', by: 'script' }]);
});

test('setSpoiled: the player path writes the global, says by player; refused without the block', () => {
    const o = office({ tom: { rec: { needs: coffee() } } });
    assert.equal(o.sys.setSpoiled('office_coffee', true, 'player'), true);
    assert.equal(o.w.calls.globals.office_coffee_spoiled, true);
    assert.deepEqual(o.emitted('object_spoiled:').map(e => e.data), [{ objectId: 'office_coffee', by: 'player' }]);
    assert.equal(o.sys.setSpoiled('kitchen_coffee', true), false);
    assert.equal('kitchen_coffee_spoiled' in o.w.calls.globals, false);
    o.sys.setSpoiled('office_coffee', false, 'player');
    assert.deepEqual(o.emitted('object_mended:').map(e => e.data), [{ objectId: 'office_coffee', by: 'player' }]);
});

test('without the block a global named <id>_spoiled does nothing', () => {
    const o = office({ tom: { rec: { needs: coffee() } } }, { objects: [officeMachine(null)] });
    o.set(true);
    o.want('tom');
    o.ticks(1);
    assert.equal(o.sys.getState('tom').job.targetId, 'office_coffee');
    assert.equal(o.emitted('object_spoiled:').length, 0);
});

test('spoilInfo: the block, spoiled now, and whether the player mends; null without the block', () => {
    const o = office({ tom: { rec: { needs: coffee() } } }, { objects: [officeMachine({ mend: { by: ['dan', 'player'] } }), kitchenMachine()] });
    assert.deepEqual(o.sys.spoilInfo('office_coffee'), { breakable: { mend: { by: ['dan', 'player'] } }, spoiled: false, playerMends: true });
    o.set(true);
    assert.equal(o.sys.spoilInfo('office_coffee').spoiled, true);
    assert.equal(o.sys.spoilInfo('kitchen_coffee'), null);
    assert.equal(o.sys.spoilInfo('nope'), null);
});

test('spoiled before a reload: a room-load scan picks it up quietly and the mender is sent', () => {
    const o = office({ dan: { rec: { needs: coffee(100) }, pos: { x: 600, y: 500 } } }, { objects: [officeMachine()], globals: { office_coffee_spoiled: true } });
    o.sys.scanMagnets();
    o.ticks(Math.ceil(11000 / NEEDS_TICK_MS));
    assert.equal(o.sys.states.get('dan').job?.visit?.kind, 'mend');
    assert.equal(o.emitted('object_spoiled:').length, 0, 'quiet');
});

const secs = s => Math.ceil(s * 1000 / NEEDS_TICK_MS);
const using = o => { o.want('tom'); o.ticks(1); o.arriveNow('tom'); o.ticks(1); assert.equal(o.sys.getState('tom').job.phase, 'using'); };
const twoStaff = { tom: { rec: { needs: coffee() } } };
const sent = (o, id) => o.evs('visit_queued').filter(e => e.npc === id).length;

test('M1: spoiled during a chat: no order until it ends, then they stop, react and choose again', () => {
    const o = office(twoStaff);
    using(o);
    o.w.setChat('tom');
    o.ticks(1);
    const moves = o.w.calls.moves.length;
    o.set(true);
    assert.equal(o.sys.getState('tom').mode, 'frozen');
    assert.equal(o.w.calls.moves.length, moves);
    assert.equal(o.evs('spoil_tried').length, 0);
    o.w.setChat(null);
    o.ticks(2);
    assert.equal(o.evs('use_spoiled').length, 1);
    assert.equal(o.sys.getState('tom').job.targetId, 'kitchen_coffee');
    assert.equal(o.emitted('npc_used:office_coffee').length, 0);
});

test('M1: an unavailable or dormant user gets no walk order from the spoiling', () => {
    for (const status of [{ ko: true }, { dormant: true }]) {
        const o = office(twoStaff);
        using(o);
        o.unavailable.add('tom');
        o.w.world.npcStatus = () => status;
        const moves = o.w.calls.moves.length;
        o.set(true);
        assert.equal(o.w.calls.moves.length, moves);
        assert.equal(o.evs('spoil_tried').length, 0);
    }
});

const menders = () => office({ dan: { rec: { needs: coffee(100), needsRooms: ['office'] }, pos: { x: 600, y: 500 } }, sue: { rec: { needs: coffee(100) }, pos: { x: 700, y: 500 } } },
    { objects: [officeMachine({ mend: { by: ['dan', 'sue'], afterSeconds: 10 } })] });

test('M2: a mender who cannot reach it is passed over for the next', () => {
    const o = menders();
    const reach = o.sys._reachable.bind(o.sys);
    o.sys._reachable = (s, obj) => s.npcId !== 'dan' && reach(s, obj);
    o.set(true);
    o.ticks(secs(140));
    assert.equal(sent(o, 'dan'), 1);
    assert.equal(o.sys.states.get('sue').job?.visit?.kind, 'mend');
});

test('M2: when every mender has failed, the list waits 5 minutes before it starts again', () => {
    const o = menders();
    o.sys._reachable = () => false;
    o.set(true);
    o.ticks(secs(255));
    assert.deepEqual([sent(o, 'dan'), sent(o, 'sue')], [1, 1]);
    o.ticks(secs(MEND_FAIL_WAIT_MS / 1000 - 30));
    assert.deepEqual([sent(o, 'dan'), sent(o, 'sue')], [1, 1], 'waiting');
    o.ticks(secs(60));
    assert.equal(sent(o, 'dan'), 2);
});

test('a room not loaded: the global keeps the state; loading registers it quietly and sends the mender', () => {
    const o = office({ dan: { rec: { needs: coffee(100) }, pos: { x: 600, y: 500 } } }, { objects: [] });
    o.set(true);
    o.ticks(secs(100));
    assert.equal(sent(o, 'dan'), 0);
    o.w.objs.push({ roomId: 'office', ...officeMachine() });
    o.sys.scanMagnets();
    o.ticks(secs(11));
    assert.equal(o.sys.states.get('dan').job?.visit?.kind, 'mend');
    assert.equal(o.emitted('object_spoiled:').length, 0);
    o.set(false);
    assert.equal(o.emitted('object_mended:').length, 1);
});

test('m2: a mend by someone else cancels the mender\'s visit, on the way or queued', () => {
    for (const wait of [11, 10]) {
        const o = menders();
        o.set(true);
        o.ticks(secs(wait));
        o.set(false);
        const dan = o.sys.states.get('dan');
        assert.equal(dan.visits.length, 0);
        assert.notEqual(dan.job?.visit?.kind, 'mend');
        assert.equal(o.emitted('npc_visit_done:').length, 0);
    }
    const q = menders();
    q.set(true);
    q.sys.enqueueVisit('dan', { kind: 'mend', at: { objectId: 'office_coffee' }, data: { objectId: 'office_coffee' } });
    q.set(false);
    assert.equal(q.sys.states.get('dan').visits.length, 0);
    assert.equal(q.emitted('npc_visit_dropped:dan').length, 1);
});

test('m3: reset() puts the spoil entries on the new clock', () => {
    const o = menders();
    o.ticks(secs(1800));
    o.set(true);
    o.sys.reset();
    o.ticks(secs(120));
    assert.equal(sent(o, 'dan'), 1);
});

test('m4: a write that changes nothing leaves no name behind', () => {
    const o = office(twoStaff);
    o.set(true);
    o.sys.setSpoiled('office_coffee', true, 'player');
    o.set(false);
    o.set(true);
    assert.deepEqual(o.emitted('object_spoiled:').map(e => e.data.by), ['script', 'script']);
});

test('m6: a spoiled producer or station is not working, though the one try is open', () => {
    const o = office(twoStaff);
    o.set(true);
    assert.equal(o.sys._pickProducer(['office_coffee']).producerId, null);
    o.sys._judged = () => true;
    o.sys._stationId = () => 'office_coffee';
    assert.equal(o.sys._deadStation(o.sys.states.get('tom'), 'caffeine'), 'office_coffee');
});

test('an unavailable mender does not hold up the next; on recovery only one mends', () => {
    for (const phase of ['queued', 'under way']) {
        const o = menders();
        const reach = o.sys._reachable.bind(o.sys);
        if (phase === 'queued') o.sys._reachable = (s, obj) => s.npcId !== 'dan' && reach(s, obj);
        o.set(true);
        o.ticks(secs(12));
        const dan = o.sys.states.get('dan'), sue = o.sys.states.get('sue');
        assert.equal(dan.visits.length, phase === 'queued' ? 1 : 0, phase);
        o.unavailable.add('dan');
        o.ticks(phase === 'queued' ? secs(62) : 2);   // queued: at the next retry
        assert.equal(sue.job?.visit?.kind, 'mend', phase);
        o.unavailable.delete('dan');
        o.sys._reachable = reach;
        o.ticks(2);
        assert.equal(dan.visits.length, 0, phase);
        assert.notEqual(dan.job?.visit?.kind, 'mend', phase);
        o.arriveNow('sue');
        o.ticks(secs(25));
        assert.deepEqual(o.emitted('object_mended:').map(e => e.data.by), ['sue'], phase);
    }
});
