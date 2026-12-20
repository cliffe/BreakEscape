// m01 R3 wiring (MI2's fix/m01-r3, review minor 2): the floor-clear presence latch, Kevin's
// two launch latches and the retired surrender text. Static checks on the mapping rows.
// Run with: node test/js/m01-r3-latches.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ERB = readFileSync(join(root, 'scenarios/m01_first_contact/scenario.json.erb'), 'utf8');

// The text of one mapping row: from the line holding `marker` to the next row or the end of the list.
function row(marker) {
    const at = ERB.indexOf(marker);
    assert.ok(at >= 0, `row not found: ${marker}`);
    const start = ERB.lastIndexOf('\n            {', at);
    const ends = [ERB.indexOf('\n            {', at), ERB.indexOf('\n          ]', at)].filter((i) => i > 0);
    return ERB.slice(start, Math.min(...ends));
}
const cond = (r) => r.match(/"condition": "([^"]*)"/)[1];
const sets = (r) => Object.keys(JSON.parse(r.match(/"setGlobal": (\{[^}]*\})/)[1]));

test('floor-clear waits for the player out of the break room, and is perceivable', () => {
    const r = row("Says the auditors want the floor to themselves.");
    assert.match(cond(r), /!globalVars\.m01_player_in_break_room/);
    assert.match(r, /"whenPerceivable": true/);
    assert.match(r, /"onceOnly": true/);
    assert.ok(!/m01_floor_cleared/.test(cond(r)), 'a bark must not read a global it sets');
});

test('break-room latch sets on entry and clears on the generic main-office room_entered', () => {
    const set = row('"eventPattern": "room_entered:break_room", "cooldown": 0');
    assert.deepEqual(sets(set), ['m01_player_in_break_room']);
    assert.match(set, /"m01_player_in_break_room": true/);
    const clear = row("\"condition\": \"data.roomId === 'main_office_area'\"");
    assert.match(clear, /"eventPattern": "room_entered",/, 'clear must use the generic event, which fires before the specific one');
    assert.match(clear, /"m01_player_in_break_room": false/);
    assert.match(ERB, /"m01_player_in_break_room": false/);
});

test("Kevin's launch barks: each sets its own latch and reads only the other's", () => {
    const room = row('"eventPattern": "room_entered:it_room", "onceOnly": true, "delayMs": 1500');
    const near = row('"condition": "value === true && !globalVars.kevin_ko && !globalVars.m01_kevin_launch_room_barked && globalVars.m01_player_in_it_room === true"');
    assert.deepEqual(sets(room), ['m01_kevin_launch_room_barked']);
    assert.deepEqual(sets(near), ['m01_kevin_launch_barked']);
    assert.match(cond(room), /!globalVars\.m01_kevin_launch_barked/);
    assert.match(cond(near), /!globalVars\.m01_kevin_launch_room_barked/);
    assert.ok(!/m01_kevin_launch_room_barked/.test(cond(room)), 'room bark reads its own latch');
    assert.ok(!/m01_kevin_launch_barked\b/.test(cond(near)), 'near bark reads its own latch');
});

test('retired surrender text stays in place with a literal "false" condition', () => {
    const r = row('"eventPattern": "global_variable_changed:derek_surrendered",\n              "condition": "false"');
    assert.equal(cond(r), 'false');
});
