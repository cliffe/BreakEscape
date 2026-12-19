// m01 find_derek_access (unlock_room, derek_office): pins what completes it. Every client route that
// opens the door emits an event objectives-manager listens to, so no legitimate route skips it
// (static trace, 6 Dec 2026). The room_entered:derek_office mapping deliberately does not complete it.
// Run with: node --test test/js/m01-derek-access-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, '../..', p), 'utf8');
const erb = read('scenarios/m01_first_contact/scenario.json.erb');
const om = read('public/break_escape/js/systems/objectives-manager.js');

test('find_derek_access completes through door events, plus the A29 catch-up if the office was opened before Kevin', () => {
    assert.equal((erb.match(/"completeTask": "find_derek_access"/g) || []).length, 1);
    assert.match(erb, /"eventPattern": "objective_task_completed:meet_kevin"[\s\S]*?"completeTask": "find_derek_access"/);
    assert.match(erb.match(/"taskId": "find_derek_access"[\s\S]*?\}/)[0], /"type": "unlock_room"/);
});
test('room_entered:derek_office mapping exists once and sets a global only', () => {
    const maps = erb.match(/"eventPattern": "room_entered:derek_office"[\s\S]*?"sendTimedMessage"/g) || [];
    assert.equal(maps.length, 1);
    assert.doesNotMatch(maps[0], /completeTask/);
    assert.match(maps[0], /"derek_office_entered": true/);
});
test('objectives-manager listens to both door events and matches the unlocked room', () => {
    assert.match(om, /on\('door_unlocked', \(data\) => \{\s*this\.handleRoomUnlock\(data\.connectedRoom\)/);
    assert.match(om, /on\('door_unlocked_by_npc', \(data\) => \{\s*this\.handleRoomUnlock\(data\.roomId\)/);
});
test('every client door-opening route emits one of them', () => {
    const us = read('public/break_escape/js/systems/unlock-system.js');
    assert.match(us, /emit\('door_unlocked', \{\s*roomId: doorProps\.roomId,\s*connectedRoom: doorProps\.connectedRoom/);
    assert.match(us, /emit\('door_unlocked_by_npc', \{ roomId, npcId: opener/);
    assert.match(read('public/break_escape/js/systems/npc-game-bridge.js'), /emit\('door_unlocked_by_npc', \{\s*roomId/);
    assert.match(read('public/break_escape/js/systems/apply-actions.js'), /emit\('door_unlocked', \{ roomId: action\.room_id, connectedRoom: action\.room_id/);
});
