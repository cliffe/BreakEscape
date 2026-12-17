// A tap on a gate door from inside its secured room (the eh_lodge porch door into the foyer) opens
// the gate for one hold window and then WALKS the player through it, as a single tap. Before this the
// tap only opened the gate and left him standing there (the hold ran out and the next tap only re-opened
// it), so the first door of Eldritch Hacker refused a plain tap.
// doors.js asks window.walkThroughOpenedGate(sprite) after an 'exit' or 'leave' outcome; game.js turns
// that into doorGates.walkThroughTarget + movePlayerToPoint. A player outside a barring gate is refused
// and never walked. Run with: node test/js/door-gates-exit-walk-through.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = {};
console.log = () => {};
const { DoorGates } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));

const stubs = {
    '../utils/constants.js': dataUrl(
        'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 320, GRID_UNIT_HEIGHT_PX = 288, DOOR_INTERACTION_RANGE = 64;'),
    './unlock-system.js': dataUrl(`
        export async function notifyServerUnlock() { return { success: true, roomData: { id: 'porch' } }; }
        export function playerHoldsRfidCredentialFor() { return false; }
        export function handleUnlock() {}
    `),
    '../utils/locked-hint.js': pathToFileURL(join(js, 'utils/locked-hint.js')).href,
    './interaction-repeat.js': dataUrl('export function isRepeatInteraction() { return false; }'),
    './room-ready.js': dataUrl('export async function waitForRoomReady() { return { ready: true }; }')
};
let doorsSrc = readFileSync(join(js, 'systems/doors.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) doorsSrc = doorsSrc.split(`'${spec}'`).join(`'${url}'`);
const { handleDoorInteraction } = await import(dataUrl(doorsSrc));
globalThis.Phaser = { Math: { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } } };

// The foyer holds the gate; the porch is the secured room. The foyer is NORTH of the porch, so
// the foyer's door is on its south wall and the porch's sprite on the porch's north wall.
const GATE = { openFor: [], openRadius: 64, holdMs: 2500, playerMayPassIf: 'never_set' };
function setup(room, player) {
    window.player = { ...player };
    window.currentPlayerRoom = room;
    window.lastPlayerRoom = room;
    window.gameState = { globalVariables: { never_set: false } };
    window.eventDispatcher = { emit() {} };
    window.pathfindingManager = { markDoorWalkable() {}, unmarkDoor() {}, rebuildWorldGrid() {} };
    window.gameAlert = () => {};
    window.rooms = { foyer: {}, porch: {} };
    window.roomDataCache = new Map();
    const mk = (roomId, connectedRoom, direction) => ({
        x: 100, y: 100, active: true, body: { enable: true },
        doorProperties: { roomId, connectedRoom, direction, worldX: 100, worldY: 100, open: false, locked: false }
    });
    const gates = new DoorGates();
    const foyerSide = mk('foyer', 'porch', 'south');
    const porchSide = mk('porch', 'foyer', 'north');
    assert.equal(gates.register(foyerSide, GATE), true);
    assert.equal(gates.register(porchSide, null), true);
    window.doorGates = gates;
    const walked = [];
    window.walkThroughOpenedGate = (sprite) => { walked.push(sprite); };
    return { gates, g: gates.groupsFor('porch')[0], foyerSide, porchSide, walked };
}

test('inside the porch, a tap on the shut door opens it and walks him through', async () => {
    const s = setup('porch', { x: 100, y: 130 });
    await handleDoorInteraction(s.porchSide);
    assert.equal(s.g.open, true, 'the gate is open');
    assert.deepEqual(s.walked, [s.porchSide], 'and the tap walks him on through it');
    const t = s.gates.walkThroughTarget(s.porchSide, { x: 100, y: 130 });
    assert.ok(t && t.y < s.g.cy, 'the target is on the far (foyer) side of the doorway');
});

test('inside the porch, a tap on a door that is already open still walks him through', async () => {
    const s = setup('porch', { x: 100, y: 130 });
    s.gates.exitOpen(s.g, Date.now());
    await handleDoorInteraction(s.porchSide);
    assert.deepEqual(s.walked, [s.porchSide]);
});

test('in the foyer the tap is refused and he is never walked into the porch', async () => {
    const s = setup('foyer', { x: 100, y: 70 });
    await handleDoorInteraction(s.foyerSide);
    assert.equal(s.g.open, false);
    assert.deepEqual(s.walked, []);
});
