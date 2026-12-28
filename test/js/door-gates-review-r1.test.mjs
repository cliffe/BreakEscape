// A cloned badge at a gate that is already open walks him through without presenting it twice; and a floor tap
// past a gate that only registers when the far room loads carries on to the tapped spot once it is open.
// Run with: node test/js/door-gates-review-r1.test.mjs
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
const source = (f) => readFileSync(join(js, f), 'utf8');
const { DoorGates } = await import(dataUrl(source('systems/door-gates.js')));
const { createDoorWalkIn } = await import(pathToFileURL(join(js, 'systems/door-walk-in.js')).href);

globalThis.__r1 = { clone: false, requests: 0 };
const stubs = {
    '../utils/constants.js': dataUrl(
        'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 320, GRID_UNIT_HEIGHT_PX = 288, DOOR_INTERACTION_RANGE = 64;'),
    './unlock-system.js': dataUrl(`
        export async function notifyServerUnlock() { globalThis.__r1.requests++; return { success: true, roomData: {} }; }
        export function playerHoldsRfidCredentialFor() { return globalThis.__r1.clone; }
        export function handleUnlock() {}
    `),
    '../utils/locked-hint.js': pathToFileURL(join(js, 'utils/locked-hint.js')).href,
    './interaction-repeat.js': dataUrl('export function isRepeatInteraction() { return false; }'),
    './room-ready.js': dataUrl('export async function waitForRoomReady() { return { ready: true }; }')
};
let doorsSrc = source('systems/doors.js');
for (const [spec, url] of Object.entries(stubs)) doorsSrc = doorsSrc.split(`'${spec}'`).join(`'${url}'`);
const { handleDoorInteraction } = await import(dataUrl(doorsSrc));
globalThis.Phaser = { Math: { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } } };

// The foyer (north) holds the gate; the porch (south) is the secured room
function setup({ room, y, mayPassIf, registerFoyer = true, clone = false }) {
    Object.assign(globalThis.__r1, { clone, requests: 0 });
    const toasts = [], walked = [], moves = [];
    window.player = { x: 100, y };
    window.currentPlayerRoom = window.lastPlayerRoom = room;
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit() {} };
    window.pathfindingManager = { markDoorWalkable() {}, unmarkDoor() {}, rebuildWorldGrid() {} };
    window.gameAlert = (m) => toasts.push(m);
    window.rooms = { foyer: {}, porch: {} };
    window.roomDataCache = new Map();
    const mk = (roomId, connectedRoom, direction) => ({
        x: 100, y: 100, active: true, body: { enable: true },
        doorProperties: { roomId, connectedRoom, direction, worldX: 100, worldY: 100, open: false, locked: false }
    });
    const gates = new DoorGates();
    const foyerSide = mk('foyer', 'porch', 'south');
    const porchSide = mk('porch', 'foyer', 'north');
    const cfg = { openFor: [], openRadius: 64, holdMs: 2500, ...(mayPassIf ? { playerMayPassIf: mayPassIf } : {}) };
    const register = () => gates.register(foyerSide, cfg);
    if (registerFoyer) register();
    gates.register(porchSide, null);
    window.doorGates = gates;
    window.walkThroughOpenedGate = (sprite) => { walked.push(sprite); };
    for (const k of ['doorWalkBegin', 'doorWalkOpened', 'doorWalkCancel', 'doorWalkOpening', 'loadRoom']) delete window[k];
    return { gates, g: () => gates.groupsFor('porch')[0], foyerSide, porchSide, walked, toasts, moves, register };
}
const outside = (o) => setup({ room: 'foyer', y: 70, clone: true, ...o });

test('clone at a shut gate: one request, it opens and he stays; the open gate then walks him with no second request or toast', async () => {
    const s = outside({ mayPassIf: 'never_set' });
    await handleDoorInteraction(s.foyerSide);
    assert.equal(s.g().open, true);
    assert.deepEqual([globalThis.__r1.requests, s.toasts.length, s.walked.length], [1, 1, 0]);
    await handleDoorInteraction(s.foyerSide);
    assert.deepEqual([globalThis.__r1.requests, s.toasts.length, s.walked.length], [1, 1, 1]);
});

test('clone at a gate already held open: it is presented once, and he walks through', async () => {
    for (const mayPassIf of [undefined, 'never_set']) {      // lets him by; open but bars him
        const s = outside({ mayPassIf });
        s.gates.open(s.g(), Date.now());
        await handleDoorInteraction(s.foyerSide);
        assert.deepEqual([globalThis.__r1.requests, s.toasts.length, s.walked.length], [1, 1, 1], String(mayPassIf));
    }
});

test('once the gate has shut again the clone is presented again, and he stays', async () => {
    const s = outside({ mayPassIf: 'never_set' });
    await handleDoorInteraction(s.foyerSide);
    s.gates.update(Date.now() + 60000);
    assert.equal(s.g().open, false);
    await handleDoorInteraction(s.foyerSide);
    assert.deepEqual([globalThis.__r1.requests, s.walked.length], [2, 0]);
});

// The porch is secured and the foyer not loaded, so the porch's sprite cannot know it is a gate until it loads
async function floorTapPastUnloadedGate(spot) {
    const s = setup({ room: 'porch', y: 130, registerFoyer: false });
    delete window.rooms.foyer;
    window.loadRoom = async (r) => { window.rooms[r] = {}; s.register(); };
    const glue = createDoorWalkIn({
        player: () => window.player,
        throughPoint: () => ({ x: 100, y: 36 }),
        inDoorway: () => false,
        moveTo: (x, y) => s.moves.push([x, y]),
        feet: (p) => p,
        range: 64
    });
    window.doorWalkBegin = (door) => glue.begin(door, spot);
    window.doorWalkOpened = (door) => glue.opened(door);
    window.doorWalkCancel = (door) => glue.cancel(door);
    await handleDoorInteraction(s.porchSide);
    assert.equal(s.g().open, true);
    glue.cancel();
    return s;
}

test('a floor tap past a gate not yet registered opens it and carries on toward the spot', async () => {
    const s = await floorTapPastUnloadedGate({ x: 140, y: -40 });
    assert.deepEqual(s.moves, [[100, 36]], 'through the gate, the spot following');
});

test('a tap on such a gate alone opens it and he stays', async () => {
    const s = await floorTapPastUnloadedGate(null);
    assert.deepEqual(s.moves, []);
    assert.deepEqual(s.walked, []);
});
