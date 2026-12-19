// gate.deniedText is scenario text: a refused click must draw it as plain text through the real
// toast path (doors.js refuseAtGate -> window.gameAlert -> notifications.js), never as markup.
// door-gates-denied-text.test.mjs stubs gameAlert and so proves only the pass-through; this one
// renders it (gate R1 m1).
// Run with: node test/js/door-gates-denied-text-render.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>',
    { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;

// The real toast code: it sets window.gameAlert on import
await import(pathToFileURL(join(js, 'systems/notifications.js')).href);
assert.equal(typeof window.gameAlert, 'function', 'notifications.js defines window.gameAlert');

const { DoorGates } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));
const stubs = {
    '../utils/constants.js': dataUrl('export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 320, GRID_UNIT_HEIGHT_PX = 288, DOOR_INTERACTION_RANGE = 64;'),
    './unlock-system.js': dataUrl('export async function notifyServerUnlock() { return {}; } export function playerHoldsRfidCredentialFor() { return false; } export function handleUnlock() {}'),
    '../utils/locked-hint.js': pathToFileURL(join(js, 'utils/locked-hint.js')).href,
    './interaction-repeat.js': dataUrl('export function isRepeatInteraction() { return false; }'),
    './room-ready.js': dataUrl('export async function waitForRoomReady() { return { ready: true }; }')
};
let doorsSrc = readFileSync(join(js, 'systems/doors.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) doorsSrc = doorsSrc.split(`'${spec}'`).join(`'${url}'`);
const { handleDoorInteraction } = await import(dataUrl(doorsSrc));
globalThis.Phaser = { Math: { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } } };

function refusedClick(deniedText) {
    const mk = (roomId, connectedRoom, direction) => ({
        x: 100, y: 100, active: true, body: { enable: true },
        doorProperties: { roomId, connectedRoom, direction, worldX: 100, worldY: 100, open: false }
    });
    Object.assign(window, {
        player: { x: 100, y: 150, body: { left: 91, right: 109, top: 133, bottom: 145 } },
        currentPlayerRoom: 'lobby', lastPlayerRoom: 'lobby',
        gameState: { globalVariables: { never: false } },
        eventDispatcher: { emit() {} },
        cancelClickToMove: () => {},
        pathfindingManager: { markDoorWalkable() {}, unmarkDoor() {}, rebuildWorldGrid() {} },
        playUISound: () => {},
        rooms: { lobby: {}, porch: {} },
        roomDataCache: new Map()
    });
    const gates = new DoorGates();
    window.doorGates = gates;
    const a = mk('lobby', 'porch', 'north');
    gates.register(a, { openFor: ['guard'], openRadius: 56, holdMs: 2500, playerMayPassIf: 'never', deniedText });
    gates.register(mk('porch', 'lobby', 'south'), null);
    return handleDoorInteraction(a);
}

test('markup in deniedText is drawn as text in the real toast, not as elements', async () => {
    const container = document.getElementById('notification-container');
    const markup = '<img src=x onerror="window.__pwned=1"><b>bolted</b>';
    await refusedClick(markup);
    const toast = container.querySelector('.notification');
    assert.ok(toast, 'the refusal raised a toast');
    assert.equal(container.querySelector('img'), null, 'no <img> element was created');
    assert.equal(container.querySelector('b'), null, 'no <b> element was created');
    assert.ok(toast.textContent.includes(markup), `the toast text shows the markup verbatim: ${toast.textContent}`);
    assert.equal(window.__pwned, undefined);
});
