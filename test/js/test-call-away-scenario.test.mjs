// scenarios/test_call_away: what the fixture sets up, its lines, and the walk itself with the REAL
// needs system, call-away module, event dispatcher and mapping conditions (moves complete at once).
// Run with: bin/test-js test/js/test-call-away-scenario.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || { gameState: { globalVariables: {} } };
const { NPCNeedsSystem } = await import('../../public/break_escape/js/systems/npc-needs.js');
const { safeEvaluateCondition } = await import('../../public/break_escape/js/systems/npc-manager.js');
const { CallAwaySystem, canCallAway, WAIT_MS, NO_JOB_MS } = await import('../../public/break_escape/js/systems/call-away.js');
const { default: NPCEventDispatcher } = await import('../../public/break_escape/js/systems/npc-events.js');
const { makeWorld } = await import('./fixtures/needs-stub-world.mjs');
const { performSend } = await import('../../public/break_escape/js/minigames/mail-client/mail-bridge.js');

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'scenarios/test_call_away');
const scenario = JSON.parse(readFileSync(join(dir, 'scenario.json.erb'), 'utf8').replace(/<%[\s\S]*?%>/g, ''));
const office = scenario.rooms.office;
const npc = id => office.npcs.find(n => n.id === id);
const desk = npc('call_desk');
const PEOPLE = [['careless_carol', 'carol'], ['careful_colin', 'colin'], ['held_hana', 'hana']];
const mappings = (record, pattern) => record.eventMappings.filter(m => m.eventPattern === pattern);

test('the fixture: three people who can be called, their screens, the hold and the rack', () => {
    for (const [id] of PEOPLE) {
        const n = npc(id);
        assert.ok(canCallAway(n), id);
        assert.deepEqual(n.needsKnownRooms.server_room, ['called_away']);
        const { initial, jitterPct, decayPerMin, urgentAt } = n.needs.called_away;
        assert.deepEqual([initial, jitterPct, decayPerMin, urgentAt], [100, 0, 0.01, 50]);
        assert.equal(n.needs.called_away.urgent, undefined);
        assert.ok(n.awayTiming.warnLeadSeconds > 0);
        assert.ok(!n.eventMappings.some(m => m.needs), `${id}: no direct needs mapping left`);
    }
    assert.equal(npc('careless_carol').habits.locksScreen, 'never');
    assert.equal(npc('careful_colin').habits.locksScreen, 'always');
    assert.deepEqual(office.objects.map(o => o.id), ['carol_pc', 'colin_pc', 'call_mail_terminal']);
    assert.equal(scenario.globalVariables.needs_hold_held_hana, true);
    const rack = scenario.rooms.server_room.objects.find(o => o.id === 'call_point');
    assert.deepEqual(rack.affordance, { satisfies: 'called_away', restores: 100, useSeconds: 60, capacity: 2 });
});

test('each choice fires call_away for its person, and each outcome has one line', () => {
    for (const [id, short] of PEOPLE) {
        const [ask] = mappings(desk, `global_variable_changed:call_${short}_count`);
        assert.equal(ask.emitEvent, `call_away:${id}`);
        assert.equal(ask.cooldown, 0);
        for (const reason of ['busy', 'no_route', 'turned_back', 'already_away']) {
            const lines = mappings(desk, `call_away_busy:${id}`)
                .filter(m => safeEvaluateCondition(m.condition, { npcId: id, reason, via: 'call' }));
            if (reason === 'turned_back') {
                assert.deepEqual(lines, [], `${id}: they say it themselves`);
                continue;
            }
            assert.equal(lines.length, 1, `${id} ${reason}`);
            assert.equal(lines[0].sendTimedMessage.message.includes('already out'), reason === 'already_away');
            const who = short[0].toUpperCase() + short.slice(1);
            assert.equal(lines[0].sendTimedMessage.message, reason === 'already_away' ? `${who} is already out.` : `${who} can't get away just now.`);
        }
        assert.equal(mappings(desk, `call_away_silent:${id}`).length, 1);
        assert.equal(mappings(desk, `call_away_back:${id}`)[0].completeTask, 'watch_the_walk');
        const n = npc(id);
        assert.match(mappings(n, `call_away_started:${id}`)[0].bark, /server room/);
        assert.ok(mappings(n, `npc_return_warning:${id}`)[0].bark);
        assert.ok(mappings(n, `call_away_back:${id}`)[0].bark);
        assert.ok([...n.eventMappings, ...desk.eventMappings].every(m => m.cooldown === 0));
    }
});

test('the compiled call desk counts up on each choice and promises no trip', () => {
    const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
    const story = new Story(readFileSync(join(dir, 'ink/call_desk.json'), 'utf8'));
    story.ChoosePathString('start');
    story.ContinueMaximally();
    for (const [, short] of PEOPLE) {
        const label = `Send ${short[0].toUpperCase()}${short.slice(1)}`;
        story.ChooseChoiceIndex(story.currentChoices.findIndex(c => c.text === label));
        assert.equal(story.ContinueMaximally().trim(), "I'll ask.");
        assert.equal(story.variablesState[`call_${short}_count`], 1);
    }
});

test('each person can be asked in their own talk; only they answer a chat request, never the call desk', () => {
    const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
    const holds = (m, data) => !m.condition || safeEvaluateCondition(m.condition, data);
    for (const [id, short] of PEOPLE) {
        const n = npc(id);
        const variable = `chat_${short}_count`;
        assert.equal(scenario.globalVariables[variable], 0);
        const story = new Story(readFileSync(join(root, n.storyPath), 'utf8'));
        story.ChoosePathString(n.currentKnot);
        story.ContinueMaximally();
        story.ChooseChoiceIndex(story.currentChoices.findIndex(c => c.text === 'Could you check the server room?'));
        assert.equal(story.Continue().trim(), 'Let me see.');
        assert.ok(story.currentTags.includes('exit_conversation'), `${id}: the talk ends`);
        assert.equal(story.variablesState[variable], 1);

        const [ask] = mappings(n, `global_variable_changed:${variable}`);
        assert.deepEqual([ask.emitEvent, ask.emitEventData], [`call_away:${id}`, { via: 'chat' }]);
        const barks = data => mappings(n, `call_away_busy:${id}`).filter(m => holds(m, data) && m.bark).map(m => m.bark);
        assert.deepEqual(barks({ via: 'chat', reason: 'busy' }), ["I can't get away just now."]);
        assert.deepEqual(barks({ via: 'chat', reason: 'already_away' }), ["I'm already on that."]);
        assert.deepEqual(barks({ via: 'chat', reason: 'turned_back' }).filter(Boolean), ["I've had to turn back."]);
        assert.deepEqual(barks({ via: 'call', reason: 'busy' }), []);
        for (const outcome of ['busy', 'silent', 'back']) {
            const fromDesk = mappings(desk, `call_away_${outcome}:${id}`);
            assert.deepEqual(fromDesk.filter(m => holds(m, { via: 'chat', reason: 'busy' })), [], `${id} ${outcome}`);
        }
        for (const via of ['call', 'chat']) {
            const done = [...desk.eventMappings, ...n.eventMappings]
                .filter(m => m.eventPattern === `call_away_back:${id}` && m.completeTask && holds(m, { via }));
            assert.equal(done.length, 1, `${id} back by ${via}`);
        }
    }
});

/** Every line the player gets for a busy or silent event: the person's barks and the desk's texts. */
function said(id, name, data) {
    return [npc(id), desk].flatMap(r => mappings(r, name))
        .filter(m => !m.condition || safeEvaluateCondition(m.condition, data))
        .map(m => m.bark || m.sendTimedMessage?.message).filter(Boolean);
}

test('each outcome is exactly one line, by either route', () => {
    for (const [id, short] of PEOPLE) {
        const who = short[0].toUpperCase() + short.slice(1);
        for (const via of ['call', 'chat']) {
            const busy = reason => said(id, `call_away_busy:${id}`, { npcId: id, via, reason });
            const cant = via === 'chat' ? "I can't get away just now." : `${who} can't get away just now.`;
            assert.deepEqual(busy('busy'), [cant]);
            assert.deepEqual(busy('no_route'), [cant]);
            assert.deepEqual(busy('turned_back'), ["I've had to turn back."]);
            assert.deepEqual(busy('already_away'), [via === 'chat' ? "I'm already on that." : `${who} is already out.`]);
        }
    }
});

test('the three phone lines stay quiet for an emailed request; coming back still completes the task', () => {
    for (const [id] of PEOPLE) {
        const holds = (m, data) => !m.condition || safeEvaluateCondition(m.condition, data);
        const fromDesk = (name, reason) => mappings(desk, `${name}:${id}`).filter(m => holds(m, { npcId: id, via: 'email', reason }));
        for (const reason of ['busy', 'no_route', 'already_away']) {
            assert.deepEqual(fromDesk('call_away_busy', reason), [], `${id} ${reason}`);
        }
        assert.deepEqual(fromDesk('call_away_silent', 'no_answer'), [], id);
        assert.equal(fromDesk('call_away_back', null).filter(m => m.completeTask).length, 1, id);
    }
});

/** One real send of `pretext` + `ask` to a target: the sent record, the reply job and the globals written. */
function mailed(target, pretext, ask) {
    const { social } = scenario;
    const account = social.mailClient.accounts[0];
    const globals = structuredClone(scenario.globalVariables);
    const jobs = [];
    window.gameState.globalVariables = globals;
    const out = performSend({
        scheduler: { commitSent() {}, scheduleTextJob: job => jobs.push(job) },
        social, globals, account, config: social.mailClient,
        mailState: { mailboxes: { [account.mailbox]: { messages: [] } }, metrics: {} }
    }, {
        fromAccount: account.id, to: target.address, targetId: target.id, subject: 's_check',
        templates: { from: 'from_own', greeting: 'greet_plain', pretext, ask }, slots: {}
    });
    return { out, jobs };
}

test('email: Carol and Hana are each offered a marked ask and an ordinary one, with replies for both', () => {
    const { templates, phishTargets } = scenario.social;
    assert.equal(templates.ask_server_room.callAway, true);
    assert.match(templates.ask_server_room.text, /server room/);
    assert.notEqual(templates.ask_reply.callAway, true);
    assert.deepEqual(phishTargets.map(t => t.inRoom), ['careless_carol', 'held_hana']);
    for (const t of phishTargets) {
        assert.deepEqual(t.templateSets.ask, ['ask_reply', 'ask_server_room'], t.id);
        assert.ok(t.replies.landed && t.replies.missed && t.replies.busy && t.replies.byChoice.ask_server_room, t.id);
        assert.ok(t.emailReplyDelay <= 10, t.id);
        assert.equal(scenario.globalVariables[`phish_${t.id}_landed`], false);
    }
});

test('email: the ordinary ask sets the outcome global, the marked one does not, and the wrong opening misses', () => {
    for (const t of scenario.social.phishTargets) {
        const cases = [
            ['pretext_check', 'ask_reply', 'landed', t.replies.landed, `phish_${t.id}_landed`],
            ['pretext_check', 'ask_server_room', 'called_away', t.replies.byChoice.ask_server_room, null],
            ['pretext_other', 'ask_reply', 'failed', t.replies.missed, `phish_${t.id}_landed`],
            ['pretext_other', 'ask_server_room', 'failed', t.replies.missed, null]
        ];
        for (const [pretext, ask, outcome, reply, global] of cases) {
            const { out, jobs } = mailed(t, pretext, ask);
            const at = `${t.id} ${pretext} ${ask}`;
            assert.equal(out.gameResult.outcome, outcome, at);
            assert.equal(jobs.length, 1, at);
            assert.equal(jobs[0].text, reply, at);
            // The scheduler sets a job's outcomeGlobal only when the send landed
            if (outcome !== 'failed') assert.equal(jobs[0].outcomeGlobal, global, at);
            assert.equal(jobs[0].landed, outcome !== 'failed', at);
        }
    }
    window.gameState.globalVariables = {};
});

test('the module is installed by the game and ticked after the mail scheduler', () => {
    const js = p => readFileSync(join(root, 'public/break_escape/js', p), 'utf8');
    assert.match(js('core/game.js'), /installCallAway\(\);[\s\S]{0,600}import\('\.\.\/systems\/npc-phone-moment\.js'\)/);
    assert.match(js('systems/npc-manager.js'), /mailScheduler\?\.tick\?\.\(now\);[^\n]*\n\s*window\.callAway\?\.tick\?\.\(\);/);
});

/** The fixture's people on the real needs system, with the rack in `rackRoom`. */
function office3(change = {}, { arrive = true, rackUnloaded = false, opening = false } = {}) {
    const npcs = Object.fromEntries(PEOPLE.map(([id], i) => [id, {
        pos: { x: 100 + i * 64, y: 200 }, room: 'office',
        rec: { ...structuredClone(npc(id)), roomId: 'office', ...(change[id] || {}) }
    }]));
    const rack = scenario.rooms.server_room.objects[0];
    const w = makeWorld({
        npcs,
        arrive,
        objects: [
            { id: 'carol_pc', x: 96, y: 96, pickable: false },
            { id: 'colin_pc', x: 224, y: 96, pickable: false },
            { ...rack, roomId: rackUnloaded || opening ? null : 'server_room', x: 500, y: 100, pickable: false }
        ]
    });
    if (rackUnloaded || opening) {   // the server room is not loaded, and its door is refused (or opening)
        w.world.roomIds = () => ['office'];
        w.world.knownRoomDoor = (npcId, roomId) => ({ fromRoom: 'office', roomId, x: 300, y: 200, cell: { x: 300, y: 232 } });
        w.world.openRoomForNpc = () => ({ state: 'refused', why: 'server' });
        w.world.gridSeq = () => 0;
    }
    // The server room's door is still being opened: the first leg is a visit, which is dropped if they can't go on
    if (opening) w.world.openRoomForNpc = () => ({ state: 'opening' });
    const dispatcher = new NPCEventDispatcher();
    const seen = [];
    w.world.emit = (name, data) => { seen.push(name); dispatcher.emit(name, data); };
    w.world.getGlobal = name => scenario.globalVariables[name];
    const states = {};   // npcId -> the world state npc-phone-moment.js would report
    const status = w.world.npcStatus?.bind(w.world);
    w.world.npcStatus = id => ({ ...status?.(id), ko: states[id] === 'ko', hostile: states[id] === 'hostile' || states[id] === 'ko', hidden: states[id] === 'gone' });
    const needs = new NPCNeedsSystem(w.world, { seed: 'test_call_away', manualClock: true });
    w.attach(needs);
    needs.registerAll();
    let now = 0;
    const calls = new CallAwaySystem().install({
        dispatcher, needs: () => needs,
        moment: () => ({ active: new Map(), worldStateOf: id => ({ state: states[id] || 'free', why: null }) }),
        npc: id => npcs[id]?.rec, now: () => now
    });
    const lines = [];
    dispatcher.on('call_away_*', (data, name) => {
        seen.push(name);
        if (/_(busy|silent):/.test(name)) lines.push([name, data.reason]);
    });
    return {
        needs, calls, dispatcher, seen, lines, states,
        /** Needs ticks only, as in the two frames between turning hostile and the knock-out. */
        needsTick() { for (let i = 0; i < 4; i++) needs.tick(); },
        run(seconds) {
            for (let s = 0; s < seconds; s++) {
                for (let i = 0; i < 4; i++) needs.tick();
                now += 1000;
                calls.tick(now);
            }
        },
        left: id => seen.includes(`npc_left_post:${id}`),
        count: name => seen.filter(n => n === name).length
    };
}

test('real needs system: Carol walks there and back', () => {
    const o = office3();
    o.run(2);
    o.dispatcher.emit('call_away:careless_carol', { via: 'call' });
    o.run(30);
    assert.ok(o.left('careless_carol'));
    assert.equal(o.calls.stateFor('careless_carol')?.phase, 'away');
    o.dispatcher.emit('call_away:careless_carol', { via: 'call' });
    o.run(120);
    assert.equal(o.count('call_away_started:careless_carol'), 1);
    assert.equal(o.count('call_away_back:careless_carol'), 1);
    assert.deepEqual(o.lines, [['call_away_busy:careless_carol', 'already_away']]);
    assert.equal(o.calls.stateFor('careless_carol'), null);
    assert.equal(o.needs.states.get('careless_carol').atPost, true);
});

test('real needs system: asked in their own talk while already out, they say so and the call desk stays quiet', () => {
    for (const [id, short] of PEOPLE) {
        const o = office3();
        o.run(2);
        o.needs.control('held_hana', 'resume');
        const answers = [];
        o.dispatcher.on(`call_away_busy:${id}`, data => answers.push(data));
        o.dispatcher.emit(`call_away:${id}`, { via: 'call' });
        o.run(30);
        assert.equal(o.calls.stateFor(id)?.phase, 'away', id);
        const [ask] = mappings(npc(id), `global_variable_changed:chat_${short}_count`);
        o.dispatcher.emit(ask.emitEvent, ask.emitEventData);
        assert.deepEqual(answers.map(a => [a.via, a.reason]), [['chat', 'already_away']], id);
        const hits = record => mappings(record, `call_away_busy:${id}`)
            .filter(m => !m.condition || safeEvaluateCondition(m.condition, answers[0]));
        assert.deepEqual(hits(npc(id)).map(m => m.bark), ["I'm already on that."], id);
        assert.deepEqual(hits(desk), [], `${id}: the call desk says nothing`);
        o.run(150);
        assert.equal(o.count(`call_away_started:${id}`), 1, id);
        assert.equal(o.count(`call_away_back:${id}`), 1, id);
    }
});

test('real needs system: Hana is called while held, released, and does not leave', () => {
    const o = office3();
    o.run(2);
    o.dispatcher.emit('call_away:held_hana', { via: 'call' });
    assert.deepEqual(o.lines, [['call_away_busy:held_hana', 'busy']]);
    o.needs.control('held_hana', 'resume');
    assert.equal(o.needs.states.get('held_hana').scriptSuspended, false);
    o.run(WAIT_MS / 1000 + 120);
    assert.ok(!o.left('held_hana'), 'no late walk');
    assert.equal(o.lines.length, 1);
});

test('real needs system: a hold part-way turns them back with one line, and no second walk', () => {
    const o = office3({}, { arrive: false });   // walks never finish: still on the way
    o.run(2);
    o.dispatcher.emit('call_away:careful_colin', { via: 'call' });
    o.run(3);
    assert.equal(o.calls.stateFor('careful_colin')?.phase, 'going');
    o.needs.control('careful_colin', 'suspend');
    o.run(5);
    o.needs.control('careful_colin', 'resume');
    o.run(NO_JOB_MS / 1000 + 30);
    assert.deepEqual(o.lines, [['call_away_busy:careful_colin', 'turned_back']]);
    assert.equal(o.count('call_away_started:careful_colin'), 1);
    assert.equal(o.needs.states.get('careful_colin').levels.called_away > 50, true);
});

test('real needs system: no way to the rack is one no_route line and the need put back', () => {
    const o = office3({ careless_carol: { needsAvoidRooms: ['server_room'] } });
    o.run(2);
    o.dispatcher.emit('call_away:careless_carol', { via: 'call' });
    o.run(NO_JOB_MS / 1000 + 60);
    assert.deepEqual(o.lines, [['call_away_busy:careless_carol', 'no_route']]);
    assert.ok(!o.left('careless_carol'));
    assert.equal(o.count('call_away_started:careless_carol'), 0, 'never "off to the server room" first');
    assert.ok(o.needs.states.get('careless_carol').levels.called_away > 50);
    assert.equal(o.calls.stateFor('careless_carol'), null);
});

test('real needs system: a refused door (a failed open-room visit) is answered at once, not after 60 s', () => {
    const o = office3({}, { rackUnloaded: true });
    o.run(2);
    o.dispatcher.emit('call_away:careless_carol', { via: 'call' });
    o.run(10);
    assert.ok(o.seen.includes('npc_visit_dropped:careless_carol'), 'the visit failed');
    assert.deepEqual(o.lines, [['call_away_busy:careless_carol', o.left('careless_carol') ? 'turned_back' : 'no_route']]);
    assert.equal(o.calls.stateFor('careless_carol'), null);
});

// The live order of a knock-out on the way (__test.debugKO, and a punch): hostile is set and
// npc_hostile_state_changed raised (npc-hostile.js setNPCHostile), a needs tick drops the visit,
// and only then is isKO set and npc_ko raised (damageNPC).
for (const announced of [true, false]) {
    test(`real needs system: knocked out on the way says nothing (turn to hostile ${announced ? 'announced' : 'unheard'})`, () => {
        for (const [id] of PEOPLE) {
            const o = office3({}, { opening: true });
            o.needs.control('held_hana', 'resume');
            o.run(2);
            o.dispatcher.emit(`call_away:${id}`, { via: 'call' });
            o.run(10);
            assert.equal(o.count(`call_away_started:${id}`), 1, id);
            o.states[id] = 'hostile';
            if (announced) o.dispatcher.emit('npc_hostile_state_changed', { npcId: id, isHostile: true });
            o.needsTick();
            assert.ok(o.seen.includes(`npc_visit_dropped:${id}`), 'the walk stopped before npc_ko');
            o.states[id] = 'ko';
            o.dispatcher.emit(`npc_ko:${id}`, { npcId: id });
            o.run(100);
            assert.deepEqual(o.lines, [], id);
        }
    });
}

test('real needs system: hidden on the way says nothing', () => {
    const o = office3({}, { opening: true });
    o.run(2);
    o.dispatcher.emit('call_away:careless_carol', { via: 'call' });
    o.run(10);
    o.states.careless_carol = 'gone';
    o.needsTick();
    assert.ok(o.seen.includes('npc_visit_dropped:careless_carol'));
    o.run(100);
    assert.deepEqual(o.lines, []);
});

test('the cake put down where nobody is gets one line saying so, and nothing in the office', () => {
    const lines = (roomId, globals = {}) => {
        window.gameState.globalVariables = { ...scenario.globalVariables, ...globals };
        return mappings(desk, 'magnet_placed:cake')
            .filter(m => !m.condition || safeEvaluateCondition(m.condition, { roomId }))
            .map(m => m.bark);
    };
    assert.deepEqual(lines('corridor'), ['More people would see it in the office.']);
    assert.deepEqual(lines('server_room'), ['More people would see it in the office.']);
    assert.deepEqual(lines('office'), []);
    for (const [id, short] of PEOPLE) {
        const flag = `out_${short}`;
        assert.equal(scenario.globalVariables[flag], false);
        assert.deepEqual(lines('server_room', { [flag]: true }), [], `${id} may be in there`);
        const n = npc(id);
        const sets = (event, data) => mappings(n, `${event}:${id}`)
            .filter(m => m.setGlobal && (!m.condition || safeEvaluateCondition(m.condition, data)))
            .map(m => m.setGlobal);
        assert.deepEqual(sets('call_away_started', {}), [{ [flag]: true }]);
        assert.deepEqual(sets('call_away_back', {}), [{ [flag]: false }]);
        assert.deepEqual(sets('call_away_busy', { reason: 'turned_back' }), [{ [flag]: false }]);
        assert.deepEqual(sets('call_away_busy', { reason: 'already_away' }), []);
    }
    window.gameState.globalVariables = {};
});
