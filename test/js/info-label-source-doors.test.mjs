// Info label R2 m1: handleDoorInteraction reports the door to window.noteInteractionSource
// (ui/info-label.js) before anything else, so the caption can latch off the door a keypad opened
// from. Removing that call must fail this test.
// Run with: node test/js/info-label-source-doors.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = {};
globalThis.Phaser = { Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } };
globalThis.__hu = [];      // handleUnlock calls
globalThis.__nsu = [];     // notifyServerUnlock calls
const { DoorGates } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));
await import(dataUrl(readFileSync(join(js, 'utils/global-condition.js'), 'utf8')
  .split("'./parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`)));

let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
const stub = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
stub('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 160, GRID_UNIT_HEIGHT_PX = 128, DOOR_INTERACTION_RANGE = 64;');
stub('./unlock-system.js', 'export const handleUnlock = (...a) => globalThis.__hu.push(a), notifyServerUnlock = async (...a) => { globalThis.__nsu.push(a); return { success: true }; }, playerHoldsRfidCredentialFor = () => false;');
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t, refusalOptions = () => ({});');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = (get, p) => Promise.resolve(p).then(() => ({ ready: true, room: get() }));');
const { handleDoorInteraction } = await import(dataUrl(src));


test('handleDoorInteraction reports the door as the interaction source, even when it is out of reach', async () => {
    const seen = [];
    window.noteInteractionSource = (s) => seen.push(s);
    window.player = { x: 0, y: 0 };
    const door = { x: 5000, y: 5000, doorProperties: { roomId: 'a', connectedRoom: 'b', direction: 'north' } };
    await handleDoorInteraction(door);
    assert.deepEqual(seen, [door]);
});

test('handleDoorInteraction tolerates a missing noteInteractionSource', async () => {
    delete window.noteInteractionSource;
    window.player = { x: 0, y: 0 };
    await handleDoorInteraction({ x: 5000, y: 5000, doorProperties: {} });
});
