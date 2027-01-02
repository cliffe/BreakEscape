// mend.by "maintenance" (NPC_NEEDS_SYSTEM 5.13): staff mend things after they're reported broken.
// Nobody is sent until <id>_reported is true: set by whoever finds it spoiled, or by a talk choice,
// phone reply or mapping. Behaviours 1 to 8 and plan review findings M1 to M4, m1 to m4.
// Run with: bin/test-js test/js/npc-mend-reported.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    NPCNeedsSystem, NEEDS_TICK_MS, requiredGlobalsHold, mendersOf, reportGlobal, MEND_RETRY_MS
} from '../../public/break_escape/js/systems/npc-needs.js';
import { makeWorld } from './fixtures/needs-stub-world.mjs';

const T = 32;
const S = 1000 / NEEDS_TICK_MS;
const secs = s => Math.ceil(s * S);
const coffee = (initial = 90) => ({ caffeine: { decayPerMin: 1, urgentAt: 50, initial } });
const upkeep = (initial = 100) => ({ maintenance: { decayPerMin: 0.01, urgentAt: 50, initial } });
const BREAK = { triedLine: "Ugh, the coffee's ruined.", mend: { by: 'maintenance', seconds: 5, afterSeconds: 10 } };
const officeMachine = (breakable = BREAK, id = 'office_coffee') => ({ id, x: 300, y: 100, affordance: { satisfies: 'caffeine', restores: 70, useSeconds: 10, breakable } });
const kitchenMachine = () => ({ id: 'kitchen_coffee', x: 900, y: 100, affordance: { satisfies: 'caffeine', restores: 70, useSeconds: 10, capacity: 3 } });

const priya = { rec: { needs: coffee() } };
const tom = { rec: { needs: coffee() }, pos: { x: 120, y: 500 } };
const dev = { rec: { needs: upkeep(80) }, pos: { x: 600, y: 500 } };
const sam = { rec: { needs: upkeep() }, pos: { x: 700, y: 500 } };

function office(npcs = { priya, dev }, { objects = [officeMachine(), kitchenMachine()], globals = {} } = {}) {
    const cfg = { npcs: {}, objects };
    for (const [id, n] of Object.entries(npcs)) {
        const pos = n.pos || { x: 100, y: 500 };
        cfg.npcs[id] = { pos: { ...pos }, rec: { id, needsHome: { room: 'office', x: pos.x / T, y: pos.y / T }, ...n.rec } };
    }
    const w = makeWorld({ ...cfg, arrive: false });
    const unavailable = new Set();
    const writes = [];
    let sys = null;
    w.world.globalHolds = cond => requiredGlobalsHold(cond, globals);
    w.world.getGlobal = name => globals[name];
    // As the live adapter: the write emits global_variable_changed, which calls onGlobalChanged
    w.world.setGlobal = (name, v) => { globals[name] = v; writes.push([name, v]); sys?.onGlobalChanged(name); };
    w.world.playerHears = () => ({ overheard: true, distance: 50 });
    w.world.playerProximity = () => ({ nearby: false, distance: null });
    w.world.npcStatus = id => (unavailable.has(id) ? { ko: true } : {});
    const boot = () => {
        sys = new NPCNeedsSystem(w.world, { seed: 5, manualClock: true });
        const realAvail = sys.isAvailable.bind(sys);
        sys.isAvailable = id => !unavailable.has(id) && realAvail(id);
        w.attach(sys);
        sys.registerAll();
        return sys;
    };
    boot();
    const o = {
        w, globals, unavailable, writes,
        get sys() { return sys; },
        /** A page reload: a new system over the same saved globals, then the room scan. */
        reload() { w.calls.emits.length = 0; boot(); sys.scanMagnets(); },
        evs: ev => sys.getLog().filter(e => e.ev === ev),
        emitted: p => w.calls.emits.filter(e => e.name.startsWith(p)).map(e => e.data),
        want: (id, level = 10) => sys.control(id, { set: { caffeine: level } }),
        ticks: n => { for (let i = 0; i < n; i++) sys.tick(); },
        arrive(id) { const d = sys.states.get(id).job.dest; w.pos[id].x = d.x; w.pos[id].y = d.y; sys.onArrived(id, 'needs'); sys.tick(); },
        set(name, v) { globals[name] = v; sys.onGlobalChanged(name); },
        spoil: (v = true) => o.set('office_coffee_spoiled', v),
        tell: (v = true) => o.set('office_coffee_reported', v),
        job: id => sys.getState(id).job,
        sent: id => sys.getLog().filter(e => e.ev === 'visit_queued' && e.npc === id).length,
        /** Wait for the mender to be sent, walk them there and let them finish. */
        mend(id = 'dev') {
            o.ticks(secs(11));
            assert.equal(o.job(id)?.visitKind, 'mend');
            o.arrive(id);
            o.ticks(secs(6));
        },
        /** Priya walks to the spoiled machine and finds it. */
        find(id = 'priya') { o.want(id); o.ticks(1); assert.equal(o.job(id).targetId, 'office_coffee'); o.arrive(id); }
    };
    return o;
}
const REPORT = by => [{ objectId: 'office_coffee', by }];

test('pure: "maintenance" is reserved, alone or with player', () => {
    assert.deepEqual(mendersOf({ mend: { by: 'maintenance' } }), { npcs: [], player: false, maintenance: true });
    assert.deepEqual(mendersOf({ mend: { by: ['maintenance', 'player'] } }), { npcs: [], player: true, maintenance: true });
    assert.equal(reportGlobal('kettle'), 'kettle_reported');
});

test('1: spoiled and not reported: nobody is sent, however long it takes', () => {
    const o = office();
    o.spoil();
    o.ticks(secs(600));
    assert.equal(o.sent('dev'), 0);
    assert.equal(o.sys._spoil.get('office_coffee').mendAt, Infinity);
    assert.deepEqual(o.emitted('object_reported:'), []);
});

test('2: found by a walker: tried line, then reported by them; the mender comes after afterSeconds', () => {
    const o = office();
    o.spoil();
    o.find();
    assert.equal(o.sys.getState('priya').talking?.line, "Ugh, the coffee's ruined.");
    assert.equal(o.globals.office_coffee_reported, true);
    assert.deepEqual(o.emitted('object_reported:'), REPORT('priya'));
    assert.equal(o.job('priya').targetId, 'kitchen_coffee');
    o.ticks(secs(8));
    assert.equal(o.sent('dev'), 0, 'not before afterSeconds');
    o.mend();
    assert.equal(o.globals.office_coffee_spoiled, false);
});

test('2: found by a user: stops, reacts and reports it', () => {
    const o = office();
    o.want('priya');
    o.ticks(1);
    o.arrive('priya');
    assert.equal(o.job('priya').phase, 'using');
    o.spoil();
    assert.deepEqual(o.emitted('object_reported:'), REPORT('priya'));
    assert.equal(o.job('priya').targetId, 'kitchen_coffee');
});

test('2: found by a queuer: reports it; two people finding it make one report', () => {
    const o = office({ priya, tom, dev });
    o.want('priya');
    o.ticks(1);
    o.arrive('priya');
    o.want('tom');
    o.sys._free = (s, obj) => obj.id !== 'office_coffee' || s.npcId === 'priya';
    const job = { ...o.sys.states.get('priya').job, phase: 'queued' };
    o.sys.states.get('tom').job = job;
    o.sys.states.get('tom').mode = 'job';
    o.spoil();
    assert.equal(o.evs('spoil_tried').length, 2);
    assert.equal(o.emitted('object_reported:').length, 1);
});

test('2, M2: a walk cut short leaves it findable', () => {
    const o = office();
    o.spoil();
    o.want('priya');
    o.ticks(1);
    assert.equal(o.job('priya').targetId, 'office_coffee');
    o.unavailable.add('priya');
    o.ticks(2);
    o.unavailable.delete('priya');
    o.want('priya');
    o.ticks(2);
    assert.equal(o.job('priya')?.targetId, 'office_coffee', 'picked again');
    o.arrive('priya');
    assert.equal(o.globals.office_coffee_reported, true);
});

test('3, 4: told through the global: one event by "script", once; then it is closed to picks', () => {
    const o = office();
    o.spoil();
    o.tell();
    o.tell();
    assert.deepEqual(o.emitted('object_reported:'), REPORT('script'));
    o.want('priya');
    o.ticks(1);
    assert.equal(o.job('priya').targetId, 'kitchen_coffee');
    o.mend();
    assert.equal(o.globals.office_coffee_spoiled, false);
});

test('5: mended by the player: both globals false, nobody sent, and it can happen again', () => {
    const o = office();
    o.spoil();
    o.tell();
    o.sys.setSpoiled('office_coffee', false, 'player');
    assert.equal(o.globals.office_coffee_reported, false);
    assert.deepEqual(o.emitted('object_mended:'), [{ objectId: 'office_coffee', by: 'player' }]);
    o.ticks(secs(60));
    assert.equal(o.sent('dev'), 0);
});

test('5, m1: mended and broken again; spoiled goes false before reported; the mender is back to 100', () => {
    const o = office();
    o.spoil();
    o.tell();
    assert.ok(o.sys.states.get('dev').levels.maintenance < 90);
    o.writes.length = 0;
    o.mend();
    assert.deepEqual(o.writes, [['office_coffee_spoiled', false], ['office_coffee_reported', false]]);
    assert.ok(o.sys.states.get('dev').levels.maintenance > 99.9);
    o.spoil();
    o.ticks(secs(60));
    assert.equal(o.sent('dev'), 1, 'not reported yet');
    o.tell();
    o.ticks(secs(11));
    assert.equal(o.sent('dev'), 2);
    assert.equal(o.emitted('object_reported:').length, 2);
});

test('m1: reported written false while still spoiled does not cancel a mend on the way', () => {
    const o = office();
    o.spoil();
    o.tell();
    o.ticks(secs(11));
    o.tell(false);
    assert.equal(o.job('dev').visitKind, 'mend');
});

test('6: reported while it is not spoiled: set back at once, no event, nobody sent', () => {
    const o = office();
    o.tell();
    assert.equal(o.globals.office_coffee_reported, false);
    assert.deepEqual(o.emitted('object_reported:'), []);
    o.ticks(secs(60));
    assert.equal(o.sent('dev'), 0);
});

test('m4: a *_reported global of anything else is left alone', () => {
    const o = office({ priya, dev }, { objects: [officeMachine(), officeMachine({ mend: { by: 'dev' } }, 'kettle'), kitchenMachine()] });
    for (const g of ['theft_reported', 'kettle_reported', 'kitchen_coffee_reported', 'unloaded_reported']) {
        o.set(g, true);
        assert.equal(o.globals[g], true, g);
    }
    assert.deepEqual(o.writes, []);
});

test('m3: a report left over from before is cleared by a new spoiling, so somebody must find it', () => {
    const o = office({ priya, dev }, { globals: { office_coffee_reported: true } });
    o.spoil();
    assert.equal(o.globals.office_coffee_reported, false);
    o.ticks(secs(60));
    assert.equal(o.sent('dev'), 0);
    o.find();
    assert.deepEqual(o.emitted('object_reported:'), REPORT('priya'));
});

test('7, M1: reload before the report: quiet, no mender, and it can still be found', () => {
    const o = office();
    o.spoil();
    o.reload();
    o.ticks(secs(60));
    assert.equal(o.sent('dev'), 0);
    assert.deepEqual(o.emitted('object_spoiled:'), []);
    o.find();
    assert.deepEqual(o.emitted('object_reported:'), REPORT('priya'));
});

test('7: reload after the report: the delay starts again quietly and the mender comes', () => {
    const o = office();
    o.spoil();
    o.tell();
    o.reload();
    assert.deepEqual(o.emitted('object_reported:'), []);
    o.ticks(secs(8));
    assert.equal(o.sent('dev'), 0);
    o.mend();
    assert.equal(o.globals.office_coffee_spoiled, false);
    assert.deepEqual(o.emitted('object_reported:'), []);
});

test('7: the clock reset keeps both states', () => {
    for (const told of [false, true]) {
        const o = office();
        o.spoil();
        if (told) o.tell();
        o.sys.reset();
        o.ticks(secs(12));
        assert.equal(o.sent('dev'), told ? 1 : 0);
        assert.equal(o.sys._spoil.get('office_coffee').tryOpen, !told);
    }
});

test('8: the mender away, then back: it stays reported and they are sent at the retry', () => {
    const o = office();
    o.unavailable.add('dev');
    o.spoil();
    o.tell();
    o.ticks(secs(30));
    assert.equal(o.sent('dev'), 0);
    o.unavailable.delete('dev');
    o.ticks(secs(45));
    assert.equal(o.sent('dev'), 1);
    assert.equal(o.globals.office_coffee_reported, true);
});

test('8, M3: nobody with the need registered yet: retried, never dropped', () => {
    const o = office({ priya, dev });
    const state = o.sys.states.get('dev');
    o.sys.states.delete('dev');
    o.spoil();
    o.tell();
    o.ticks(secs(30));
    assert.ok(Number.isFinite(o.sys._spoil.get('office_coffee').mendAt));
    o.sys.states.set('dev', state);
    o.ticks(secs(MEND_RETRY_MS / 1000) + 2);
    assert.equal(o.sent('dev'), 1);
});

test('M4: the mender finds it: says the line and starts the mend from there, without going home', () => {
    const o = office({ dev: { rec: { needs: { ...coffee(), ...upkeep() } }, pos: { x: 500, y: 500 } } });
    o.spoil();
    o.find('dev');
    assert.equal(o.sys.getState('dev').talking?.line, "Ugh, the coffee's ruined.");
    assert.deepEqual(o.emitted('object_reported:'), REPORT('dev'));
    assert.equal(o.evs('turned_back').length, 0);
    o.ticks(1);
    assert.equal(o.job('dev')?.visitKind, 'mend', 'at once');
    o.arrive('dev');
    o.ticks(secs(6));
    assert.equal(o.globals.office_coffee_spoiled, false);
    assert.equal(o.sent('dev'), 1);
});

test('M4: a mender using it when it is spoiled does the same', () => {
    const o = office({ dev: { rec: { needs: { ...coffee(), ...upkeep() } }, pos: { x: 500, y: 500 } } });
    o.want('dev');
    o.ticks(1);
    o.arrive('dev');
    o.spoil();
    o.ticks(1);
    assert.equal(o.job('dev')?.visitKind, 'mend');
    assert.equal(o.emitted('npc_used:office_coffee').length, 0);
});

test('two menders: the first free one, in the order the engine registered them, goes; the other if they cannot; one mends', () => {
    const o = office({ priya, sam, dev });
    o.spoil();
    o.tell();
    o.ticks(secs(11));
    assert.deepEqual([o.sent('sam'), o.sent('dev')], [1, 0]);
    o.unavailable.add('sam');
    o.ticks(2);
    assert.equal(o.job('dev')?.visitKind, 'mend');
    o.unavailable.delete('sam');
    o.arrive('dev');
    o.ticks(secs(6));
    assert.deepEqual(o.emitted('object_mended:'), [{ objectId: 'office_coffee', by: 'dev' }]);
    assert.equal(o.sent('sam'), 1);
});

test('unchanged: an afterSeconds object with a named mender is sent from the spoiling, no report globals', () => {
    const o = office({ priya, dev }, { objects: [officeMachine({ mend: { by: 'dev', seconds: 5, afterSeconds: 10 } }), kitchenMachine()] });
    o.spoil();
    assert.deepEqual(Object.keys(o.sys._spoil.get('office_coffee')).sort(), ['mendAt', 'since', 'tryOpen']);
    o.want('priya');
    o.ticks(1);
    assert.equal(o.sys._spoil.get('office_coffee').tryOpen, false, 'the one try, taken at the pick');
    o.arrive('priya');
    o.mend();
    assert.equal(o.globals.office_coffee_spoiled, false);
    assert.deepEqual(o.writes, [['office_coffee_spoiled', false]]);
    assert.deepEqual(o.emitted('object_reported:'), []);
});

test('the default delay is 5 s for maintenance, 30 s for a named mender; an authored one wins', () => {
    const due = mend => {
        const o = office({ priya, dev }, { objects: [officeMachine({ mend }), kitchenMachine()] });
        o.spoil();
        o.tell();
        return (o.sys._spoil.get('office_coffee').mendAt - o.sys.clockMs) / 1000;
    };
    assert.equal(due({ by: 'maintenance' }), 5);
    assert.equal(due({ by: 'dev' }), 30);
    assert.equal(due({ by: 'maintenance', afterSeconds: 40 }), 40);
});

test('the mender in a talk when the delay ends goes as soon as it closes', () => {
    const o = office();
    o.w.setChat('dev');
    o.spoil();
    o.tell();
    o.ticks(secs(25));
    assert.notEqual(o.job('dev')?.visitKind, 'mend');
    o.w.setChat(null);
    o.ticks(3);
    assert.equal(o.job('dev')?.visitKind, 'mend');
});

test('found by a second mender while a colleague is on the way: they leave it to the colleague', () => {
    const o = office({ sam, dev: { pos: { x: 400, y: 500 }, rec: { needs: { ...upkeep(), ...coffee() } } } });
    o.spoil();
    o.want('dev');
    o.ticks(1);
    assert.equal(o.job('dev').targetId, 'office_coffee');
    o.tell();
    o.ticks(secs(11));
    assert.equal(o.job('sam')?.visitKind, 'mend');
    o.arrive('dev');
    assert.equal(o.job('dev').targetId, 'kitchen_coffee');
    assert.equal(o.job('sam')?.visitKind, 'mend', 'not cancelled');
    o.arrive('sam');
    o.ticks(secs(6));
    assert.deepEqual(o.emitted('object_mended:'), [{ objectId: 'office_coffee', by: 'sam' }]);
});

test('mended by the player while the mender walks over: the visit ends, nothing is left reported', () => {
    const o = office();
    o.spoil();
    o.tell();
    o.ticks(secs(11));
    assert.equal(o.job('dev')?.visitKind, 'mend');
    o.spoil(false);
    o.ticks(2);
    assert.notEqual(o.job('dev')?.visitKind, 'mend');
    assert.equal(o.globals.office_coffee_reported, false);
    assert.ok(!o.sys._spoil.has('office_coffee'));
    o.ticks(secs(90));
    assert.equal(o.sent('dev'), 1);
});

test('the mender knocked out mid-walk after a report is sent again at the retry', () => {
    const o = office();
    o.spoil();
    o.tell();
    o.ticks(secs(11));
    assert.equal(o.job('dev')?.visitKind, 'mend');
    o.unavailable.add('dev');
    o.ticks(secs(5));
    assert.equal(o.globals.office_coffee_reported, true);
    o.unavailable.delete('dev');
    o.ticks(secs(MEND_RETRY_MS / 1000) + 2);
    assert.equal(o.job('dev')?.visitKind, 'mend');
});
