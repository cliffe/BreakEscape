// A one-way door built from a gate door (lodge spike S0a): the gate sits on the foyer's door entry into
// the porch, with openFor empty and a playerMayPassIf global nothing sets. The porch is the secured
// room, so a player in it is never barred and walks out through the door; once in the foyer he is
// barred from walking back (body solid, click refused). No engine change: the scenario is
// scenarios/test_one_way_door. Run with: node test/js/door-gates-one-way.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = {};
console.log = () => {};
const { DoorGates } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));

const scenario = readFileSync(join(here, '../../scenarios/test_one_way_door/scenario.json.erb'), 'utf8')
    .replace(/<%#[\s\S]*?%>/g, '');
const spec = JSON.parse(scenario);
const gateCfg = spec.rooms.foyer.doors[0].gate;

const NEAR = { x: 100, y: 150 };
function setup(room, player) {
    window.player = { ...player };
    window.currentPlayerRoom = room;
    window.lastPlayerRoom = room;
    window.gameState = { globalVariables: { test_door_never_set: false } };
    window.eventDispatcher = { emit() {} };
    window.pathfindingManager = { markDoorWalkable() {}, unmarkDoor() {}, rebuildWorldGrid() {} };
    const mk = (roomId, connectedRoom, direction) => ({
        x: 100, y: 100, active: true, body: { enable: true },
        doorProperties: { roomId, connectedRoom, direction, worldX: 100, worldY: 100, open: false, locked: false }
    });
    const gates = new DoorGates();
    // The foyer is south of the porch here only in the test's geometry: the door entry with the gate is the
    // foyer's, connectedRoom porch
    assert.equal(gates.register(mk('foyer', 'porch', 'south'), gateCfg), true);
    assert.equal(gates.register(mk('porch', 'foyer', 'north'), null), true);
    return { gates, g: gates.groupsFor('porch')[0] };
}

test('the scenario names a gate with no NPCs and a pass global that is never set to true', () => {
    assert.deepEqual(gateCfg.openFor, []);
    assert.equal(gateCfg.playerMayPassIf, 'test_door_never_set');
    const sets = JSON.stringify(spec.triggers) + JSON.stringify(spec.rooms);
    assert.ok(!/"key":\s*"test_door_never_set"/.test(sets), 'nothing sets the pass global');
    assert.equal(spec.globalVariables.test_door_never_set, false);
});

test('inside the porch (the secured room) the player is never barred, and his click opens the door out', () => {
    const { gates, g } = setup('porch', NEAR);
    assert.equal(g.securedRoom, 'porch');
    assert.equal(gates._playerBarred(g), false);
    assert.equal(gates.clickOutcome(g, { connectedRoom: 'porch', now: 1000 }), 'exit');
});

test('in the foyer the player is barred and his click is refused, however long he waits', () => {
    const { gates, g } = setup('foyer', NEAR);
    assert.equal(gates._playerBarred(g), true);
    assert.equal(gates.clickOutcome(g, { connectedRoom: 'porch', now: 1000 }), 'denied');
    assert.equal(gates.openToPlayer(g, 1000), false);
    gates.update(1000);
    gates.update(60000);
    assert.equal(gates.openToPlayer(g, 60000), false);
    assert.equal(g.bodyOff, false, 'the door bodies stay solid');
    assert.equal(gates.clickOutcome(g, { connectedRoom: 'porch', now: 60000 }), 'denied');
});
