// E picks the door the player faces and stands nearest to, over an object that is no nearer (ca12 studio east
// door against the training kiosk). interaction-reach.js pickInteractable: pure, with plain objects as sprites.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickInteractable, DOOR_FACED_DEG, DOOR_NEARER_SLACK_PX, DOOR_AIM_MARGIN_DEG, DOOR_OBJECT_AIMED_DEG } from '../../public/break_escape/js/systems/interaction-reach.js';

globalThis.window = globalThis.window || {};

// The studio, as live: east door at (304,80), a kiosk 27x42 with a top-left origin at (238,98)
const door = { x: 304, y: 80, active: true, doorProperties: { direction: 'east', roomId: 'studio', connectedRoom: 'lobby' } };
const kiosk = { x: 238, y: 98, displayWidth: 27, displayHeight: 42, originX: 0, originY: 0, active: true, visible: true, interactable: true,
    scenarioData: { id: 'training_kiosk', type: 'kiosk' } };
const rooms = () => ({ studio: { objects: { kiosk }, doorSprites: [door], npcSprites: [] } });
const pick = (x, y, direction, r = rooms()) => pickInteractable({ x, y, direction, body: { center: { x, y: y + 26 } } },
    { rooms: r, range: 32, rangeSq: 1024, npcReachDistSq: (p, s, d) => d, lineClear: () => true });

test('constants: faced is the E turn tolerance', () => {
    assert.equal(DOOR_FACED_DEG, 70);
    assert.ok(DOOR_NEARER_SLACK_PX > 0 && DOOR_AIM_MARGIN_DEG > 0);
});

test('walking up the wall to the door, facing up: the door, not the kiosk beside it', () => {
    const best = pick(279, 110, 'up');
    assert.equal(best.kind, 'door');
});

test('facing right at the door from in front of it: the door', () => {
    assert.equal(pick(279, 51, 'right').kind, 'door');
    assert.equal(pick(271, 70, 'down').kind, 'door');
});

test('facing the kiosk keeps the kiosk even with the door in range', () => {
    assert.equal(pick(247, 94, 'up-right').target, kiosk);
    assert.equal(pick(250, 100, 'left').target, kiosk);
});

test('a door behind the player, or one that is further than the object, does not take E', () => {
    assert.equal(pick(247, 102, 'left').target, kiosk, 'door behind');
    assert.equal(pick(255, 110, 'up').target, kiosk, 'door too far and off the facing');
});

test('a person is never displaced by a faced door', () => {
    const npc = { x: 272, y: 60, active: true, visible: true, _isNPC: true, npcId: 'p1' };
    const r = rooms(); r.studio.npcSprites = [npc];
    const best = pick(270, 62, 'right', r);
    assert.equal(best.kind, 'npc');
});

// A wall terminal on the tile beside a north door: the player faces it, E keeps it
const nDoor = { x: 160, y: 32, active: true, doorProperties: { direction: 'north', roomId: 'a', connectedRoom: 'b' } };
const terminal = { x: 176, y: 32, displayWidth: 32, displayHeight: 32, originX: 0, originY: 0, active: true, visible: true, interactable: true,
    scenarioData: { id: 'wall_terminal', type: 'terminal' } };
const nRooms = () => ({ a: { objects: { terminal }, doorSprites: [nDoor], npcSprites: [] } });

test('facing a wall terminal beside a north door keeps the terminal', () => {
    // sprite (144,38) facing right: terminal about 7 degrees off the facing, the door about 21
    const best = pick(144, 38, 'right', nRooms());
    assert.equal(best.kind, 'object');
    assert.equal(best.target, terminal);
    assert.ok(best.aimAngle <= 15);
});

test('a north door the player walks up to still wins when the object is not aimed at', () => {
    assert.equal(pick(160, 60, 'up', nRooms()).kind, 'door');
});
