import test from 'node:test';
import assert from 'node:assert/strict';
import { reachX } from '../../public/break_escape/js/systems/interaction-reach.js';

// A 42px-wide scenario object with a top-left origin, like sis02's wall panel.
const panel = { x: 385, y: 14, displayWidth: 42, originX: 0, scenarioData: {} };

test('standing below the right half measures to that part of the object', () => {
    assert.equal(reachX(panel, 418), 418);
    assert.equal(reachX(panel, 406), 406);
});

test('standing beyond either end measures to the nearest edge', () => {
    assert.equal(reachX(panel, 300), 385);
    assert.equal(reachX(panel, 500), 427);
});

test('a centred origin is respected', () => {
    const o = { x: 100, y: 0, displayWidth: 40, originX: 0.5, scenarioData: {} };
    assert.equal(reachX(o, 0), 80);
    assert.equal(reachX(o, 500), 120);
});

test('NPCs, doors and sprites without scenario data keep their own x', () => {
    assert.equal(reachX({ ...panel, _isNPC: true }, 418), 385);
    assert.equal(reachX({ ...panel, doorProperties: {} }, 418), 385);
    assert.equal(reachX({ ...panel, scenarioData: undefined }, 418), 385);
});

test('no width or no player x falls back to the sprite x', () => {
    assert.equal(reachX({ ...panel, displayWidth: 0 }, 418), 385);
    assert.equal(reachX(panel, NaN), 385);
});

import { aimX } from '../../public/break_escape/js/systems/interaction-reach.js';

test('aimX is the horizontal centre of the object', () => {
    assert.equal(aimX(panel), 406);
    assert.equal(aimX({ x: 100, displayWidth: 40, originX: 0.5, scenarioData: {} }), 100);
    assert.equal(aimX({ ...panel, _isNPC: true }), 385);
});

test('a rotated prop spans its rotated bounds', () => {
    const rot = { x: 385, y: 14, displayWidth: 42, originX: 0, rotation: 1.57, scenarioData: {},
        getBounds: () => ({ left: 350, right: 385, width: 35, centerX: 367.5 }) };
    assert.equal(reachX(rot, 300), 350);
    assert.equal(reachX(rot, 370), 370);
    assert.equal(reachX(rot, 500), 385);
    assert.equal(aimX(rot), 367.5);
});

// ── E: standing on an object, and near-ties, go by distance (Siobhan's desk, eh_lodge) ──
import { pickInteractable, feetOnObject, preferStandingOrNearer, AIM_TIE_DEG, STAND_ON_PX } from '../../public/break_escape/js/systems/interaction-reach.js';

globalThis.window = globalThis.window || {};
const prop = (id, x, y, w, h) => ({ x, y, displayWidth: w, displayHeight: h, originX: 0, originY: 0, active: true, visible: true,
    interactable: true, scenarioData: { id, type: 'notes' } });
// Top-left origins, as live: the keyboard dock, the door controller's log and the booking sheet
const dock = prop('lodge_siobhan_dock', 120, 89, 40, 15);
const doorLog = prop('lodge_door_log', 96, 70, 22, 17);
const booking = prop('lodge_booking', 99, 89, 16, 16);
const lodge = () => ({ lodge: { objects: { dock, doorLog, booking }, doorSprites: [], npcSprites: [] } });
// feet (the body centre) at fx, fy; the sprite sits 26 px above
const pickAt = (fx, fy, direction, rooms = lodge()) => pickInteractable({ x: fx, y: fy - 26, direction, body: { center: { x: fx, y: fy } } },
    { rooms, range: 32, rangeSq: 1024, npcReachDistSq: (p, s, d) => d, lineClear: () => true });

test('feetOnObject: inside the footprint, or within STAND_ON_PX of it', () => {
    assert.equal(feetOnObject({ x: 123, y: 100 }, dock), true);
    assert.equal(feetOnObject({ x: 123, y: 104 + STAND_ON_PX }, dock), true);
    assert.equal(feetOnObject({ x: 123, y: 104 + STAND_ON_PX + 1 }, dock), false);
    assert.equal(feetOnObject({ x: 123, y: 100 }, { ...dock, displayWidth: 200 }), false, 'a rug-sized footprint is not stood on');
});

test('feet inside the dock, facing up-left: the dock, not the door log picked by aim', () => {
    assert.equal(pickAt(123, 100, 'up-left').target, dock);
});

test('a clearly faced, clearly nearer object still wins over one the feet are not on', () => {
    // Beside the door log, facing it from the side: the log is nearer and faced; the dock is not underfoot
    assert.equal(pickAt(80, 80, 'right').target, doorLog);
});

test('a near-tie in aim goes to the nearer object; a clear aim lead keeps the better-aimed one', () => {
    // Feet (200,100) facing right. b is dead ahead but further; a is nearer and about 6 degrees off (inside the tie margin)
    const a = prop('a', 212, 94, 16, 16);
    const b = prop('b', 224, 92, 16, 16);
    const tie = pickAt(200, 100, 'right', { r: { objects: { a, b }, doorSprites: [], npcSprites: [] } });
    assert.ok(tie.aimAngle <= AIM_TIE_DEG, 'a is inside the margin');
    assert.equal(tie.target, a, 'the nearer object of a near-tie');
    // c is nearer too, but about 22 degrees off: b keeps E
    const c = prop('c', 212, 100, 16, 16);
    const clear = pickAt(200, 100, 'right', { r: { objects: { c, b }, doorSprites: [], npcSprites: [] } });
    assert.equal(clear.target, b, 'a clearly better-aimed object still wins');
});

test('preferStandingOrNearer: a penalised seat never displaces a plain object', () => {
    const plain = { kind: 'object', score: 500, dist: 20, aimAngle: 0.5, standing: false, penalised: false };
    const seat = { kind: 'object', score: 30100, dist: 4, aimAngle: 0, standing: true, penalised: true };
    assert.equal(preferStandingOrNearer(plain, [plain, seat]), plain);
});
