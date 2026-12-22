// A far tap where the hits are one object plus only NPCs is a tap on the object (m02 bed2_pump_dock
// under roaming_ward_nurse): walk there and use it on arrival, never the overlap walk that uses
// nothing. Also: the LOS shortcut in player.js arms the direct-walk stall watch.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as tapPick from '../../public/break_escape/js/systems/tap-pick.js';
import { directWalkStall, DIRECT_WALK_STALL_MS } from '../../public/break_escape/js/systems/path-doorways.js';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dock = { id: 'dock', depth: 10 };
const nurse = { id: 'nurse', _isNPC: true, depth: 80 };
const nurse2 = { id: 'nurse2', _isNPC: true, depth: 80 };
const door = { id: 'd', doorProperties: {} };
const seated = (n) => !!n.seated;

test('objectOverNpcs: one object plus one NPC gives the object', () => {
    assert.equal(tapPick.objectOverNpcs([nurse, dock]), dock);
});
test('objectOverNpcs: one object plus two NPCs gives the object', () => {
    assert.equal(tapPick.objectOverNpcs([nurse, dock, nurse2]), dock);
});
test('objectOverNpcs: an NPC alone, an object alone, two objects, or a door are not it', () => {
    assert.equal(tapPick.objectOverNpcs([nurse]), null);
    assert.equal(tapPick.objectOverNpcs([dock]), null);
    assert.equal(tapPick.objectOverNpcs([dock, { id: 'b' }, nurse]), null);
    assert.equal(tapPick.objectOverNpcs([door, nurse]), null);
    assert.equal(tapPick.objectOverNpcs([]), null);
    assert.equal(tapPick.objectOverNpcs(undefined), null);
});
test('objectOverNpcs: a seat is never the object', () => {
    assert.equal(tapPick.objectOverNpcs([nurse, dock], (o) => o === dock), null);
});
test('objectOverNpcs: a seated NPC drawn above the object is not a tap on the object', () => {
    const sitter = { ...nurse, seated: true };
    assert.equal(tapPick.objectOverNpcs([sitter, dock], () => false, seated), null);
});
test('objectOverNpcs: a standing NPC drawn above the object still gives the object', () => {
    assert.equal(tapPick.objectOverNpcs([nurse, dock], () => false, seated), dock);
});
test('objectOverNpcs: a seated NPC drawn under the object still gives the object', () => {
    const sitter = { ...nurse, seated: true, depth: 5 };
    const top = { ...dock, depth: 90 };
    assert.equal(tapPick.objectOverNpcs([top, sitter], () => false, seated), top);
});

test('directWalkStall: blocked samples wait, then replan once; after that a contact stops', () => {
    const st = { replanned: false, hist: [] };
    const t0 = 1000;
    assert.equal(directWalkStall(st, { blocked: true, dist: 80, now: t0 }), 'wait');
    assert.equal(directWalkStall(st, { blocked: true, dist: 80, now: t0 + 50 }), 'wait');
    assert.equal(directWalkStall(st, { blocked: true, dist: 80, now: t0 + DIRECT_WALK_STALL_MS }), 'replan');
    assert.equal(st.replanned, true);
    const after = { replanned: true, hist: [] };
    assert.equal(directWalkStall(after, { blocked: true, dist: 80, now: t0 + 400 }), 'stop');
});

test('player.js: the LOS shortcut arms the direct-walk stall watch as a fresh leg (replan count capped per tap)', () => {
    const src = readFileSync(join(js, 'core/player.js'), 'utf8');
    assert.match(src, /playerFollowingPath = false;(?:\s*\/\/[^\n]*)*\s*directWalk = directWalkNextLeg\(directWalk\);/);
});

// keepsTap (m08 Nightshade at a locker): a flagged NPC drawn above the one object keeps the tap on
// her figure; objectOverNpcs itself is unchanged for the unflagged nurse (the default above)
test('keepsTapNpc: a flagged standing NPC drawn above the object wins; the unflagged nurse still gives the object', () => {
    const deps = (flag) => ({ keepsTap: (n) => flag && n === nurse, onFigure: () => true, onPixels: () => true });
    assert.equal(tapPick.keepsTapNpc({ npcsUnderTap: [nurse], objectsUnderTap: [dock] }, deps(true)), nurse);
    assert.equal(tapPick.keepsTapNpc({ npcsUnderTap: [nurse], objectsUnderTap: [dock] }, deps(false)), null);
    assert.equal(tapPick.objectOverNpcs([nurse, dock], () => false, seated), dock);
});
