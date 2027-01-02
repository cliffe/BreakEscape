// scenarios/test_call_away: the cake (a magnet) beside calling people away, on the REAL needs system,
// call-away module, workstation state, event dispatcher and mapping conditions. Walks take no time
// unless a person is held mid-walk.
// Run with: bin/test-js test/js/test-call-away-food.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || { gameState: { globalVariables: {} } };
const { NPCNeedsSystem, requiredGlobalsHold } = await import('../../public/break_escape/js/systems/npc-needs.js');
const { safeEvaluateCondition } = await import('../../public/break_escape/js/systems/npc-manager.js');
const { CallAwaySystem } = await import('../../public/break_escape/js/systems/call-away.js');
const { WorkstationState } = await import('../../public/break_escape/js/systems/workstation-state.js');
const { default: NPCEventDispatcher } = await import('../../public/break_escape/js/systems/npc-events.js');
const { makeWorld } = await import('./fixtures/needs-stub-world.mjs');

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'scenarios/test_call_away');
const scenario = JSON.parse(readFileSync(join(dir, 'scenario.json.erb'), 'utf8').replace(/<%[\s\S]*?%>/g, ''));
const office = scenario.rooms.office;
const cake = scenario.rooms.corridor.objects.find(o => o.id === 'cake');
const IDS = ['careless_carol', 'careful_colin', 'held_hana'];
const [CAROL, COLIN, HANA] = IDS;
const npc = id => office.npcs.find(n => n.id === id);
// The server fills habits.screen from habits.locksScreen (NpcHabits.fill_screen_habit!)
const LOCK = { never: 0, sometimes: 0.5, always: 1 };
// The stub world has no walls: a person's room follows where they stand
const roomAt = x => (x < 450 ? 'office' : x < 800 ? 'server_room' : 'corridor');
const AT = { office: { x: 160, y: 300 }, server_room: { x: 600, y: 300 }, corridor: { x: 900, y: 300 } };

function world({ held = true } = {}) {
    const npcs = Object.fromEntries(IDS.map((id, i) => {
        const rec = { ...structuredClone(npc(id)), roomId: 'office' };
        const habit = rec.habits?.locksScreen;
        if (habit) rec.habits.screen = { lockChance: LOCK[habit] };
        return [id, { pos: { x: 100 + i * 64, y: 200 }, room: 'office', rec }];
    }));
    const rack = scenario.rooms.server_room.objects[0];
    const w = makeWorld({
        npcs,
        arrive: true,
        objects: [
            { id: 'carol_pc', x: 96, y: 96, pickable: false },
            { id: 'colin_pc', x: 224, y: 96, pickable: false },
            { ...rack, roomId: 'server_room', x: 500, y: 100, pickable: false },
            { ...cake, roomId: 'corridor', ...AT.corridor }
        ]
    });
    const move = w.world.moveTo;
    const walking = new Map();   // npcId -> the arrival held back
    const slow = new Set();      // whose walks take until arrive()
    let needs;
    w.world.moveTo = (id, x, y, speed, opts) => {
        if (slow.has(id)) { walking.set(id, { x, y, moveId: opts.moveId }); return {}; }
        w.pos[id].roomId = roomAt(x);
        return move(id, x, y, speed, opts);
    };
    const globals = { ...scenario.globalVariables, needs_hold_held_hana: held };
    const removed = [];
    const dispatcher = new NPCEventDispatcher();
    const seen = [];
    const emit = (name, data) => { seen.push([name, data]); dispatcher.emit(name, data); };
    Object.assign(w.world, {
        emit,
        getGlobal: name => globals[name],
        setGlobal: (name, v) => { globals[name] = v; },
        globalHolds: cond => requiredGlobalsHold(cond, globals),
        chatterConfig: () => scenario.chatter,
        playerHears: () => ({ overheard: true, distance: 60 }),
        playerProximity: () => ({ nearby: true, distance: 60 }),
        removeMagnet: id => { removed.push(id); w.objs.find(o => o.id === id).roomId = null; return true; }
    });
    needs = new NPCNeedsSystem(w.world, { seed: 'test_call_away', manualClock: true });
    w.attach(needs);
    needs.registerAll();
    const pcs = new WorkstationState({
        objects: () => office.objects,
        npcs: () => IDS.map(id => npcs[id].rec),
        on: (p, cb) => dispatcher.on(p, cb),
        emit,
        setGlobal: (name, v) => { globals[name] = v; },
        roll: (id, salt) => needs.roll(id, salt),
        clockMs: () => needs.clockMs
    });
    pcs.install();
    let now = 0;
    const calls = new CallAwaySystem().install({
        dispatcher, needs: () => needs, moment: () => null,
        npc: id => npcs[id]?.rec, now: () => now
    });
    for (const what of ['busy', 'silent', 'started', 'back']) {
        dispatcher.on(`call_away_${what}:*`, (data, name) => seen.push([name, data]));
    }

    const item = w.objs.find(o => o.id === 'cake');
    const run = seconds => {
        for (let s = 0; s < seconds; s++) {
            for (let i = 0; i < 4; i++) needs.tick();
            now += 1000;
            calls.tick(now);
        }
    };
    /** Run a second at a time until fn() holds. */
    const until = (fn, what, seconds = 200) => {
        for (let s = 0; s < seconds; s++) { if (fn()) return; run(1); }
        assert.fail(`never happened: ${what}`);
    };
    run(2);
    return {
        needs, calls, dispatcher, globals, removed, item, run, until,
        /** The player puts the cake down in a room, as item-drop.js does. */
        drop(roomId) { Object.assign(item, { roomId, ...AT[roomId] }); assert.equal(needs.onItemDropped('cake'), true); },
        pickUp() { item.roomId = null; },
        call(id) { dispatcher.emit(`call_away:${id}`, { via: 'call' }); },
        slow: id => slow.add(id),
        arrive(id) {
            slow.delete(id);
            const m = walking.get(id);
            walking.delete(id);
            Object.assign(w.pos[id], { x: m.x, y: m.y, roomId: roomAt(m.x) });
            needs.onArrived(id, 'needs', m);
        },
        job: id => needs.states.get(id).job,
        state: id => needs.states.get(id),
        eating: id => needs.states.get(id).job?.targetId === 'cake' && needs.states.get(id).job.phase === 'using',
        names: prefix => seen.filter(([n]) => n.startsWith(prefix)),
        count: name => seen.filter(([n]) => n === name).length,
        outcomes: id => ['started', 'busy', 'silent'].flatMap(k => seen.filter(([n]) => n === `call_away_${k}:${id}`).map(() => k)),
        locked: id => !!globals[`${office.objects.find(o => o.owner === id).id}_screen_locked`],
        /** The return-warning barks the player would hear. */
        warnings: id => seen.filter(([n]) => n === `npc_return_warning:${id}`).flatMap(([n, data]) => npc(id).eventMappings
            .filter(m => m.eventPattern === n && (!m.condition || safeEvaluateCondition(m.condition, data)))),
        everyoneHome: () => IDS.every(id => needs.states.get(id).atPost && !needs.states.get(id).job)
    };
}

test('the fixture: the cake, who has an appetite, and the line that says who has none', () => {
    assert.equal(cake.takeable && cake.droppable, true);
    assert.deepEqual(cake.affordance.magnet, { tempt: 30, servings: 2, perPerson: 1, announce: 'news_cake' });
    assert.equal(cake.affordance.useSeconds, 20);
    assert.ok(cake.affordance.useSeconds < scenario.rooms.server_room.objects[0].affordance.useSeconds);
    assert.equal(scenario.chatter.news_cake.length, 1);
    for (const id of [CAROL, COLIN]) {
        assert.deepEqual(npc(id).needs.hunger, { initial: 60, jitterPct: 0, decayPerMin: 0.01, urgentAt: 40 });
    }
    assert.equal(npc(HANA).needs.hunger, undefined);
    assert.equal(scenario.globalVariables.cake_servings, cake.affordance.magnet.servings);
    const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
    const story = new Story(readFileSync(join(root, npc(HANA).storyPath), 'utf8'));
    story.ChoosePathString('start');
    assert.match(story.ContinueMaximally(), /Everyone here lives on cake except me\./);
});

test('nobody goes for cake left where it was found, and nobody gets hungry enough to need it', () => {
    const o = world();
    o.run(600);
    assert.deepEqual(o.names('npc_left_post'), []);
    assert.deepEqual(o.names('npc_need_parked'), []);
});

test('Carol and Colin come and Hana does not: two slices, two at once, the screen habit of each', () => {
    const o = world({ held: false });
    o.drop('office');
    o.until(() => o.eating(CAROL) && o.eating(COLIN), 'both eating');
    assert.equal(o.globals.cake_servings, 0);
    assert.equal(o.locked(CAROL), false, "Carol's screen stays open");
    assert.equal(o.locked(COLIN), true, "Colin's locks");
    assert.equal(o.job(HANA), null);
    o.run(120);
    assert.equal(o.count(`npc_left_post:${HANA}`), 0);
    for (const id of [CAROL, COLIN]) {
        assert.equal(o.count(`npc_left_post:${id}`), 1, id);
        assert.equal(o.warnings(id).length, 1, `${id}: one return warning for the cake trip`);
    }
    assert.deepEqual(o.names('call_away_'), [], 'a cake trip is no call-away');
    assert.ok(o.everyoneHome());
});

test('a cake trip warns once for each of them, while they are still eating', () => {
    const o = world();
    o.drop('office');
    for (const id of [CAROL, COLIN]) {
        o.until(() => o.count(`npc_return_warning:${id}`) === 1, `${id} warned`);
        assert.ok(o.eating(id), `${id}: still at the cake`);
        assert.equal(o.names(`npc_return_warning:${id}`)[0][1].objectId, 'cake');
    }
    o.run(200);
    for (const id of [CAROL, COLIN]) {
        assert.equal(o.warnings(id).length, 1, id);
        assert.equal(o.warnings(id)[0].bark, 'Heading back to my desk now.');
    }
    assert.ok(o.everyoneHome());
});

test('a called-away trip still has its return warning', () => {
    const o = world();
    o.call(CAROL);
    o.run(120);
    assert.equal(o.warnings(CAROL).length, 1);
});

test('finished cake draws nobody, and calling still works after it', () => {
    const o = world();
    o.drop('office');
    o.run(120);
    assert.deepEqual(o.removed, ['cake']);
    const left = o.names('npc_left_post').length;
    o.run(300);
    assert.equal(o.names('npc_left_post').length, left);
    o.call(CAROL);
    o.run(150);
    assert.equal(o.count(`call_away_started:${CAROL}`), 1);
    assert.equal(o.count(`call_away_back:${CAROL}`), 1);
});

test('word gets round: Carol finds it in the server room and tells Colin back in the office', () => {
    const o = world();
    o.drop('server_room');
    o.call(CAROL);
    o.until(() => o.count(`npc_told:${COLIN}`) === 1, 'Colin told', 400);
    assert.equal(o.names(`npc_announced:${CAROL}`)[0][1].line, scenario.chatter.news_cake[0]);
    o.until(() => o.eating(COLIN), 'Colin eating');
});

test('moved cake works: unseen in the server room, then picked up and put down in the office', () => {
    const o = world();
    o.drop('server_room');
    o.run(60);
    assert.deepEqual(o.names('npc_left_post'), [], 'nobody has seen it');
    o.pickUp();
    o.run(5);
    o.drop('office');
    o.until(() => o.eating(CAROL) && o.eating(COLIN), 'both eating');
});

test('cake picked up on the way sends them back, and they come again when it is put down', () => {
    const o = world();
    o.slow(CAROL);
    o.drop('office');
    o.until(() => o.job(CAROL)?.targetId === 'cake' && !o.state(CAROL).atPost, 'Carol on the way');
    o.pickUp();
    o.run(2);
    assert.notEqual(o.job(CAROL)?.targetId, 'cake');
    o.arrive(CAROL);
    o.run(60);
    o.drop('office');
    o.until(() => o.eating(CAROL), 'Carol eating');
});

test('cake put down during a called-away trip: the trip finishes first', () => {
    const o = world();
    o.call(CAROL);
    o.until(() => o.calls.stateFor(CAROL)?.phase === 'away', 'Carol at the rack');
    o.drop('server_room');
    o.run(20);
    assert.equal(o.job(CAROL)?.need, 'called_away', 'still at the rack');
    assert.equal(o.globals.cake_servings, 2, 'no slice taken yet');
    o.until(() => o.eating(CAROL), 'Carol eating after the rack');
    assert.ok(o.state(CAROL).levels.called_away > 50, 'the rack was finished');
    o.until(() => o.count(`call_away_back:${CAROL}`) === 1, 'back');
    o.run(200);
    assert.deepEqual(o.outcomes(CAROL), ['started']);
    assert.equal(o.count(`call_away_back:${CAROL}`), 1);
    assert.equal(o.locked(CAROL), false);
    assert.ok(o.everyoneHome());
});

test('cake put down while a called person is still walking: they carry on to the rack', () => {
    const o = world();
    o.slow(COLIN);
    o.call(COLIN);
    o.until(() => o.job(COLIN)?.need === 'called_away' && !o.state(COLIN).atPost, 'Colin on the way');
    o.drop('office');
    o.run(5);
    assert.equal(o.job(COLIN)?.need, 'called_away');
    o.arrive(COLIN);
    o.until(() => o.calls.stateFor(COLIN)?.phase === 'away', 'Colin at the rack');
    assert.equal(o.locked(COLIN), true);
    o.run(200);
    assert.deepEqual(o.outcomes(COLIN), ['started']);
    assert.equal(o.count(`call_away_back:${COLIN}`), 1);
});

for (const [id, locks] of [[CAROL, false], [COLIN, true]]) {
    test(`${id} called while eating: one outcome, then the trip and back`, () => {
        const o = world();
        o.drop('office');
        o.until(() => o.eating(id), `${id} eating`);
        o.call(id);
        o.until(() => o.calls.stateFor(id)?.phase === 'away', 'at the rack');
        assert.equal(o.locked(id), locks);
        o.run(200);
        assert.deepEqual(o.outcomes(id), ['started']);
        assert.equal(o.count(`call_away_back:${id}`), 1);
        assert.equal(o.calls.stateFor(id), null);
        assert.equal(o.state(id).atPost, true);
    });
}

test('Hana does not come for cake once the story lets them go, and can still be called', () => {
    const o = world();
    o.needs.control(HANA, 'resume');
    o.drop('office');
    o.run(120);
    assert.equal(o.count(`npc_left_post:${HANA}`), 0);
    o.call(HANA);
    o.run(150);
    assert.deepEqual(o.outcomes(HANA), ['started']);
});
