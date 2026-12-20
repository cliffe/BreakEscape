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
    const sys = { _barkEls: () => [a, b, c], _removeBark: (el) => { removed.push(el); el._removing = true; } };
    assert.equal(fn.call(sys, 'agent_0x99'), 1);
    assert.deepEqual(removed, [a]);
    assert.equal(fn.call(sys, null), 0);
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

test('walk-on Derek walks out through the break room, and a re-entry row hides him once that walk is done', () => {
    const n = npc('derek_lawson_walkon');
    assert.ok(n, 'walk-on found');
    const maps = n.eventMappings;
    const arrived = maps.find((m) => m.eventPattern === 'npc_arrived:derek_lawson_walkon');
    assert.deepEqual(arrived.walkOut, { to: 'break_room' });
    assert.equal(arrived.setVisible, undefined, 'no vanish in view');
    assert.equal(arrived.setGlobal.m01_derek_walk_done, true);
    const last = maps[maps.length - 1];
    assert.equal(last.eventPattern, 'room_entered:main_office_area');
    assert.equal(last.setVisible, false);
    assert.equal(cond(last, { globals: { m01_derek_walk_done: true } }), true);
    assert.equal(cond(last, { globals: { m01_derek_walk_done: false } }), false);
    assert.ok(!maps.some((m) => m.eventPattern === 'game_loaded' && /m01_derek_walk_done === true/.test(m.condition || '')),
        'no game_loaded row for a finished walk: this room loads after that event');
});
