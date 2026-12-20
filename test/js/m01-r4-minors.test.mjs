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
        const enter = maps[maps.length - 2], leave = maps[maps.length - 1];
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

test('walk-on Derek walks back out to hallway_east, never into the break room; the walk is done only when he has left', () => {
    const n = npc('derek_lawson_walkon');
    assert.ok(n, 'walk-on found');
    const maps = n.eventMappings;
    const arrived = maps.find((m) => m.eventPattern === 'npc_arrived:derek_lawson_walkon');
    assert.deepEqual(arrived.walkOut, { to: 'hallway_east' });
    assert.equal(arrived.setVisible, undefined, 'no vanish in view');
    assert.equal(arrived.setGlobal, undefined, 'walk_done is not set as the walk starts, so the door and reload guards stay live');
    assert.ok(!maps.some((m) => m.walkOut?.to === 'break_room' || m.walkIn?.to === 'break_room'), 'never into the room the real Derek is in');
    const leave = maps[maps.length - 2];   // R6 Proof 2 (the walk_heard row is last)
    assert.equal(leave.eventPattern, 'room_entered');
    assert.equal(leave.setVisible, false);
    assert.deepEqual(leave.setGlobal, { m01_derek_walk_done: true });
    const mid = { m01_derek_walk_seen: true };
    for (const room of ['it_room', 'reception_area', 'hallway_west', 'hallway_east']) {
        assert.equal(cond(leave, { data: { roomId: room }, globals: mid }), true, `leaving for ${room} hides him mid-walk`);
    }
    assert.equal(cond(leave, { data: { roomId: 'main_office_area' }, globals: mid }), false, 'entering the main office does not');
    assert.equal(cond(leave, { data: { roomId: 'break_room' }, globals: mid }), false, 'the break room has its own door row');
    assert.equal(cond(leave, { data: { roomId: 'it_room' }, globals: { m01_derek_walk_seen: true, m01_derek_walk_done: true } }), false, 'once done, nothing');
    assert.equal(cond(leave, { data: { roomId: 'it_room' }, globals: {} }), false, 'before the walk is seen, nothing');
    const left = maps[maps.length - 3];
    assert.equal(left.eventPattern, 'npc_left:derek_lawson_walkon');
    assert.deepEqual(left.setGlobal, { m01_derek_walk_done: true });
    const reentry = maps[maps.length - 4];
    assert.equal(reentry.eventPattern, 'room_entered:main_office_area');
    assert.equal(reentry.setVisible, false);
    assert.equal(cond(reentry, { globals: { m01_derek_walk_done: true } }), true);
    assert.equal(cond(reentry, { globals: { m01_derek_walk_done: false } }), false);
    const door = maps.find((m) => m.eventPattern === 'door_opened');
    assert.equal(cond(door, { data: { connectedRoom: 'break_room' }, globals: { m01_derek_walk_seen: true } }), true, 'door guard live mid-walk');
});

test('R6 delta m4: walk_heard is set on arrival, last, only after the beat has fired', () => {
    const maps = npc('derek_lawson_walkon').eventMappings;
    const heard = maps[maps.length - 1];
    assert.equal(heard.eventPattern, 'npc_arrived:derek_lawson_walkon');
    assert.deepEqual(heard.setGlobal, { m01_derek_walk_heard: true });
    assert.equal(cond(heard, { globals: { m01_derek_walk_seen: true } }), true);
    assert.equal(cond(heard, { globals: {} }), false);
    assert.equal(scenario.globalVariables.m01_derek_walk_heard, false, 'declared, false');
});

test('R6 Proof 3 C: the held walk-in bark survives Fatima\'s floor-clear row, and no condition uses ||', () => {
    const maps = npc('derek_lawson_walkon').eventMappings;
    const beat = maps.find((m) => m.eventPattern === 'room_entered:main_office_area' && m.walkIn);
    const base = { server_room_entered: true, m01_derek_walk_seen: true };
    assert.equal(cond(beat, { globals: { server_room_entered: true } }), true, 'fresh: starts');
    assert.equal(cond(beat, { globals: { ...base, m01_floor_cleared: true } }), true, 'the bark re-check after floor-clear passes');
    assert.equal(cond(beat, { globals: { ...base, m01_floor_cleared: true, m01_derek_walk_done: true } }), false, 'done: never');
    assert.equal(cond(beat, { globals: { ...base, m01_break_room_visited: true } }), false, 'break room seen first: no walk');
    // npc-manager safeEvaluateCondition only splits && chains: an '||' never fires
    for (const m of maps) assert.ok(!(m.condition || '').includes('||'), `no '||' in ${m.eventPattern}`);
});
