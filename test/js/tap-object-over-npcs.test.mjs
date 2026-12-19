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

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dock = { id: 'dock' };
const nurse = { id: 'nurse', _isNPC: true };
const nurse2 = { id: 'nurse2', _isNPC: true };
const door = { id: 'd', doorProperties: {} };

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

test('player.js: the LOS shortcut arms the direct-walk stall watch, so a moving NPC gets a wait and one replan', () => {
    const src = readFileSync(join(js, 'core/player.js'), 'utf8');
    assert.match(src, /playerFollowingPath = false;(?:\s*\/\/[^\n]*)*\s*directWalk = \{ armed: true, hist: \[\], replanned: directWalk\.replanned \};/);
});
