// gate.deniedText: a gate's own refusal sentence (doors.js refuseAtGate) for a refused click
// and for the bump. The default stays the staff-only sentence; the lockedHint still follows
// whichever line shows; the text goes to gameAlert as a plain string.
// Run with: node test/js/door-gates-denied-text.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = {};
console.log = () => {};
const { DoorGates, normaliseGate } =
    await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));

const stubs = {
    '../utils/constants.js': dataUrl('export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 320, GRID_UNIT_HEIGHT_PX = 288, DOOR_INTERACTION_RANGE = 64;'),
    './unlock-system.js': dataUrl('export async function notifyServerUnlock() { return {}; } export function playerHoldsRfidCredentialFor() { return false; } export function handleUnlock() {}'),
    '../utils/locked-hint.js': pathToFileURL(join(js, 'utils/locked-hint.js')).href,
    './interaction-repeat.js': dataUrl('export function isRepeatInteraction() { return false; }'),
    './room-ready.js': dataUrl('export async function waitForRoomReady() { return { ready: true }; }')
};
let doorsSrc = readFileSync(join(js, 'systems/doors.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) doorsSrc = doorsSrc.split(`'${spec}'`).join(`'${url}'`);
const { handleDoorInteraction, handleGateBump } = await import(dataUrl(doorsSrc));
globalThis.Phaser = { Math: { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } } };

const DEFAULT = 'Access denied: this door only opens for authorised staff.';
const OWN = 'The porch door is bolted behind you for the night.';

// A one-way gate: lobby (south, outside) into porch (north, secured); nobody it opens for
function setup(gate, extra = {}) {
    const alerts = [];
    const mk = (roomId, connectedRoom, direction, more = {}) => ({
        x: 100, y: 100, active: true, body: { enable: true },
        doorProperties: { roomId, connectedRoom, direction, worldX: 100, worldY: 100, open: false, ...more }
    });
    window.player = { x: 100, y: 150, body: { left: 91, right: 109, top: 133, bottom: 145 } };
    window.currentPlayerRoom = 'lobby';
    window.lastPlayerRoom = 'lobby';
    window.gameState = { globalVariables: { never: false } };
    window.eventDispatcher = { emit() {} };
    window.cancelClickToMove = () => {};
    window.pathfindingManager = { markDoorWalkable() {}, unmarkDoor() {}, rebuildWorldGrid() {} };
    window.playUISound = () => {};
    window.rooms = { lobby: {}, porch: {} };
    window.roomDataCache = new Map();
    window.gameAlert = (msg, type, title, ms) => alerts.push({ msg, type, title, ms });
    const gates = new DoorGates();
    window.doorGates = gates;
    const a = mk('lobby', 'porch', 'north', extra);
    const b = mk('porch', 'lobby', 'south');
    gates.register(a, gate);
    gates.register(b, null);
    return { gates, a, g: gates.groupsFor('porch')[0], alerts };
}
const base = { openFor: ['guard'], openRadius: 56, holdMs: 2500, playerMayPassIf: 'never' };

test('normaliseGate: deniedText is a trimmed non-empty string or null', () => {
    assert.equal(normaliseGate({ ...base, deniedText: `  ${OWN} ` }).deniedText, OWN);
    for (const v of [undefined, '', '   ', 7, ['x'], {}]) assert.equal(normaliseGate({ ...base, deniedText: v }).deniedText, null);
});

test('a refused click without deniedText shows the default sentence', async () => {
    const s = setup(base);
    await handleDoorInteraction(s.a);
    assert.equal(s.alerts.length, 1);
    assert.equal(s.alerts[0].msg, DEFAULT);
    assert.equal(s.alerts[0].type, 'error');
});

test('a refused click with deniedText shows it in place of the default', async () => {
    const s = setup({ ...base, deniedText: OWN });
    await handleDoorInteraction(s.a);
    assert.equal(s.alerts.length, 1);
    assert.equal(s.alerts[0].msg, OWN);
});

test('the bump uses deniedText, and the default without it', () => {
    for (const [gate, want] of [[{ ...base, deniedText: OWN }, OWN], [base, DEFAULT]]) {
        const s = setup(gate);
        s.gates.open(s.g, 1000);
        assert.equal(handleGateBump(s.a, 1000), true);
        assert.equal(s.alerts[0].msg, want);
    }
});

test('the lockedHint still follows either line', async () => {
    const HINT = 'Ask Gwen about the night latch.';
    for (const [gate, line] of [[{ ...base, deniedText: OWN }, OWN], [base, DEFAULT]]) {
        const s = setup(gate, { lockedHint: HINT });
        await handleDoorInteraction(s.a);
        assert.equal(s.alerts[0].msg, `${line.replace(/[.\s]+$/, '')}. ${HINT}`);
    }
});

test('markup in deniedText reaches gameAlert as the same plain string', async () => {
    const s = setup({ ...base, deniedText: '<img src=x onerror=alert(1)>' });
    await handleDoorInteraction(s.a);
    assert.equal(s.alerts[0].msg, '<img src=x onerror=alert(1)>');
});
