// m01 R4 minors: launch cards only in the NPC's room (presence latches), the abort-code card dismissed
// when the launch device is pressed, closedToastOnSkip, Maya's re-entry line.
// Run with: node test/js/m01-r4-minors.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderScenario, npcsOf, root } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m01_first_contact');
assert.ok(scenario, error);
const js = (rel) => readFileSync(join(root, 'public/break_escape/js', rel), 'utf8');
const npc = (id) => npcsOf(scenario).find((n) => n.id === id);
const cond = (m, ctx) => new Function('value', 'data', 'globalVars', `return (${m.condition || 'true'});`)(ctx.value, ctx.data || {}, ctx.globals || {});

test('closedToastOnSkip is set at the top level', () => {
    assert.equal(scenario.closedToastOnSkip, true);
});

for (const [id, room, latch, roomBarked] of [
    ['sarah_obrien', 'reception_area', 'm01_player_in_reception', 'm01_sarah_launch_room_barked'],
    ['kevin_park', 'it_room', 'm01_player_in_it_room', 'm01_kevin_launch_room_barked'],
]) {
    test(`${id}: launch card needs the player in ${room}; latch rows are last`, () => {
        const n = npc(id);
        assert.ok(n, `${id} found`);
        const maps = n.eventMappings;
        const launch = maps.find((m) => m.eventPattern === 'global_variable_changed:player_launched_attack');
        const g = (extra) => ({ [latch]: false, ...extra });
        assert.equal(cond(launch, { value: true, globals: g({ [latch]: true }) }), true, 'in room: fires');
        assert.equal(cond(launch, { value: true, globals: g({}) }), false, 'elsewhere: does not');
        assert.equal(cond(launch, { value: true, globals: g({ [latch]: true, [roomBarked]: true }) }), false, 'room mapping already gave it');
        const enter = maps.find((m) => m.setGlobal?.[latch] === true), leave = maps.find((m) => m.setGlobal?.[latch] === false);
        assert.equal(enter.eventPattern, 'room_entered');
        assert.equal(cond(enter, { data: { roomId: room } }), true); assert.equal(cond(enter, { data: { roomId: 'x' } }), false);
        assert.deepEqual(enter.setGlobal, { [latch]: true });
        assert.equal(leave.eventPattern, 'room_entered');
        assert.deepEqual(leave.setGlobal, { [latch]: false });
        assert.equal(cond(leave, { data: { roomId: room } }), false, 'entering the room does not clear it');
        assert.equal(cond(leave, { data: { roomId: 'main_office_area' } }), true, 'any other room clears it');
        assert.equal(enter.cooldown, 0); assert.equal(leave.cooldown, 0);
        assert.equal(scenario.globalVariables[latch], false, 'latch declared');
        // the room mapping stays first, so the line still reaches the player on the next entry
        assert.equal(maps[0].eventPattern, `room_entered:${room}`);
    });
}

test('the launch device dismisses HaX\'s cards on abort and launch', () => {
    const dev = npcsOf(scenario).flatMap((n) => n.itemsHeld || []).find((i) => i.type === 'launch-device');
    const hax = npcsOf(scenario).find((n) => n.id === dev.onLaunch.dismissBarksFrom);
    assert.ok(hax, 'dismissBarksFrom is a real NPC id');
    assert.equal(dev.onAbort.dismissBarksFrom, dev.onLaunch.dismissBarksFrom);
});

// The two real methods, run on stubs
function method(src, name, indent) {
    const m = src.match(new RegExp(`\\n${indent}${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n${indent}\\}\\n`));
    assert.ok(m, `${name} found`);
    return new Function(...m[1].split(',').map((s) => s.trim()).filter(Boolean), m[2]);
}

test('dismissBarksFrom closes only that contact\'s toasts', () => {
    const fn = method(js('systems/npc-barks.js'), 'dismissBarksFrom', '  ');
    const a = { _npcId: 'agent_0x99' }, b = { _npcId: 'other' }, c = { _npcId: 'agent_0x99', _removing: true };
    const removed = [];
    const held = { npcId: 'agent_0x99', text: 'held' }, otherHeld = { npcId: 'other' }, queued = { npcId: 'agent_0x99' };
    const deferred = [held, otherHeld], barkQueue = [queued];
    const settled = [];
    const sys = { _barkEls: () => [a, b, c], _removeBark: (el) => { removed.push(el); el._removing = true; },
        deferredBarkQueue: deferred, barkQueue, _settleReaction: (p, why) => settled.push([p, why]) };
    assert.equal(fn.call(sys, 'agent_0x99'), 3, 'one toast, one held, one queued');
    assert.deepEqual(removed, [a]);
    assert.equal(sys.deferredBarkQueue, deferred, 'filtered in place: a running release holds this array');
    assert.deepEqual(deferred, [otherHeld]);
    assert.deepEqual(barkQueue, []);
    assert.deepEqual(settled, [[held, 'dismissed'], [queued, 'dismissed']]);
    assert.equal(fn.call(sys, null), 0);
});

test('the abort-code text is skipped at delivery once the device has launched or aborted', () => {
    const hax = npc('agent_0x99');
    const row = hax.eventMappings.find((m) => m.eventPattern === 'item_picked_up:launch-device' && m.sendTimedMessage);
    assert.equal(row.sendTimedMessage.skipIfGlobal, 'ready_for_debrief');
    const dev = npcsOf(scenario).flatMap((n) => n.itemsHeld || []).find((i) => i.type === 'launch-device');
    assert.equal(dev.onLaunch.setGlobal.ready_for_debrief, true);
    assert.equal(dev.onAbort.setGlobal.ready_for_debrief, true);
});

test('applyChoiceConfig dismisses before it emits the choice event', () => {
    const fn = method(js('minigames/flag-station/flag-station-minigame.js'), 'applyChoiceConfig', '    ');
    const order = [];
    globalThis.window = {
        barkSystem: { dismissBarksFrom: (id) => order.push(`dismiss:${id}`) },
        eventDispatcher: { emit: (e) => order.push(`emit:${e}`) },
        gameState: { globalVariables: {} },
    };
    try { fn.call({}, { dismissBarksFrom: 'agent_0x99', emitEvent: 'attack_launched' }); } finally { delete globalThis.window; }
    assert.deepEqual(order.slice(0, 2), ['dismiss:agent_0x99', 'emit:attack_launched']);
});

const live = (maps) => maps.filter((m) => m.condition !== 'false');

test('walk-on Derek plays in the IT room, never in the break room; the walk is done only when he has left', () => {
    const n = npc('derek_lawson_walkon');
    assert.ok(n, 'walk-on found');
    const maps = n.eventMappings;
    const arrived = live(maps).find((m) => m.eventPattern === 'npc_arrived:derek_lawson_walkon' && m.walkOut);
    assert.deepEqual(arrived.walkOut, { to: 'main_office_area' });
    assert.equal(arrived.setVisible, undefined, 'no vanish in view');
    assert.equal(arrived.setGlobal, undefined, 'walk_done is not set as the walk starts, so the reload guard stays live');
    assert.ok(!maps.some((m) => m.walkOut?.to === 'break_room' || m.walkIn?.to === 'break_room'), 'never into the room the real Derek is in');
    for (const i of [0, 3, 5, 6]) assert.equal(maps[i].condition, 'false', `row ${i} retired in place`);
    const leave = live(maps).find((m) => m.eventPattern === 'room_entered' && m.setVisible === false);
    assert.deepEqual(leave.setGlobal, { m01_door_log_wiped: true });
    const done = maps.at(-1);
    assert.equal(done.eventPattern, 'room_entered');
    assert.equal(done.condition, leave.condition, 'the second half fires with the first');
    assert.deepEqual(done.setGlobal, { m01_derek_walk_done: true });
    const mid = { m01_derek_walk_seen: true };
    for (const room of ['main_office_area', 'server_room', 'reception_area']) {
        assert.equal(cond(leave, { data: { roomId: room }, globals: mid }), true, `leaving for ${room} hides him mid-walk`);
    }
    assert.equal(cond(leave, { data: { roomId: 'it_room' }, globals: mid }), false, 'entering the IT room does not');
    assert.equal(cond(leave, { data: { roomId: 'main_office_area' }, globals: { ...mid, m01_derek_walk_done: true } }), false, 'once done, nothing');
    assert.equal(cond(leave, { data: { roomId: 'main_office_area' }, globals: {} }), false, 'before the walk is seen, nothing');
    const left = maps.find((m) => m.eventPattern === 'npc_left:derek_lawson_walkon');
    assert.deepEqual(left.setGlobal, { m01_derek_walk_done: true });
});

test('R6 delta m4: walk_heard and the log wipe are set on arrival, only after the beat has fired', () => {
    const heard = npc('derek_lawson_walkon').eventMappings.find((m) => m.setGlobal?.m01_derek_walk_heard);
    assert.equal(heard.eventPattern, 'npc_arrived:derek_lawson_walkon');
    assert.deepEqual(heard.setGlobal, { m01_derek_walk_heard: true, m01_door_log_wiped: true });
    assert.equal(cond(heard, { globals: { m01_derek_walk_seen: true } }), true);
    assert.equal(cond(heard, { globals: {} }), false);
    assert.equal(scenario.globalVariables.m01_derek_walk_heard, false, 'declared, false');
    assert.equal(scenario.globalVariables.m01_door_log_wiped, false, 'declared, false');
});

test('the walk-in beat starts once, on the IT room, and no condition uses ||', () => {
    const maps = npc('derek_lawson_walkon').eventMappings;
    const beat = live(maps).find((m) => m.eventPattern === 'room_entered:it_room' && m.walkIn);
    assert.deepEqual(beat.walkIn.to, { x: 6, y: 3 }, 'Derek stops behind the station monitor, not inside the chalkboard');
    assert.equal(cond(beat, { globals: { server_room_entered: true } }), true, 'fresh: starts');
    assert.equal(cond(beat, { globals: { server_room_entered: true, m01_derek_walk_seen: true } }), true, 'the bark re-check passes');
    assert.equal(cond(beat, { globals: { server_room_entered: true, m01_derek_walk_done: true } }), false, 'done: never');
    assert.equal(cond(beat, { globals: { server_room_entered: true, derek_confronted: true } }), false, 'confronted: never');
    // npc-manager safeEvaluateCondition only splits && chains: an '||' never fires
    for (const m of maps) assert.ok(!(m.condition || '').includes('||'), `no '||' in ${m.eventPattern}`);
});

test('door log wipe: exactly one of Kevin or HaX reports it, whatever Kevin and the player are doing', () => {
    const all = Object.values(scenario.rooms).flatMap((r) => r.npcs || []).concat(scenario.npcs || []);
    const rows = all.flatMap((x) => (x.eventMappings || []).filter((m) => m.eventPattern === 'global_variable_changed:m01_derek_walk_done'
        && (m.condition || '').includes('m01_door_log_wiped')));
    assert.equal(rows.length, 4, 'Kevin (log unread, log read), HaX (Kevin KO), HaX (player away)');
    const speaking = (globals, oldValue = false) => rows.filter((m) => cond(m, { value: true, data: { oldValue }, globals }));
    for (const kevin_ko of [false, true]) for (const m01_player_in_it_room of [false, true]) for (const doc_it_incident_log of [false, true]) {
        const g = { m01_door_log_wiped: true, kevin_ko, m01_player_in_it_room, doc_it_incident_log };
        assert.equal(speaking(g).length, 1, `one speaker: ko=${kevin_ko} present=${m01_player_in_it_room}`);
        assert.equal(!!speaking(g)[0].bark, !kevin_ko && m01_player_in_it_room, 'Kevin only when up and watched');
        assert.equal(speaking({ ...g, m01_door_log_wiped: false }).length, 0, 'no wipe: silent');
        assert.equal(speaking(g, true).length, 0, 'done set again: silent');
    }
});
