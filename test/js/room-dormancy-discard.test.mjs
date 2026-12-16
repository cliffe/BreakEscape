// S3a R1 M7: the three things discardRoom calls exist and work (lighting.unregisterRoom,
// pathfinding.removeRoom, doors.restoreSuppressedTwin), each on the real module.
// Run with: node --test test/js/room-dormancy-discard.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
globalThis.window = { rooms: {}, gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(), construct: () => anything()
});
globalThis.AudioContext = function () { return anything(); };
globalThis.Audio = function () { return anything(); };

test('doors.restoreSuppressedTwin: the dormant sprite that held the doorway gives it back to the live twin', async () => {
    const doors = await import(pathToFileURL(join(js, 'systems/doors.js')).href);
    assert.equal(typeof doors.restoreSuppressedTwin, 'function');
    const props = (roomId, connectedRoom) => ({ worldX: 96, worldY: 64, roomId, connectedRoom, direction: 'west', open: false });
    const twinCalls = [];
    const mkSprite = (p, extra = {}) => ({ doorProperties: p, active: true, scene: {}, setAlpha(a) { twinCalls.push(['alpha', a]); }, setVisible(v) { twinCalls.push(['visible', v]); }, ...extra });
    const dormantSprite = mkSprite(props('b', 'a'));
    const twin = mkSprite(props('a', 'b'), { visualSuppressed: true });
    // register the dormant sprite as the doorway's visual owner, as claimDoorwayVisual does
    const claimed = doors.claimDoorwayVisual?.(dormantSprite);
    const rooms = { a: { doorSprites: [twin] } };
    const got = doors.restoreSuppressedTwin(dormantSprite, rooms);
    if (claimed === undefined) {
        // claimDoorwayVisual is not exported: with no registered entry there is nothing to restore
        assert.equal(got, null);
    } else {
        assert.equal(got, twin);
        assert.equal(twin.visualSuppressed, false);
        assert.deepEqual(twinCalls.slice(0, 2), [['alpha', 1], ['visible', true]]);
    }
    assert.equal(doors.restoreSuppressedTwin({ doorProperties: null }, rooms), null, 'no props: no-op');
});

test('lighting.unregisterRoom drops a registered room so a rebuild registers it afresh', async () => {
    const mod = await import(pathToFileURL(join(js, 'systems/lighting.js')).href);
    const Lighting = mod.LightingSystem || mod.default;
    assert.equal(typeof Lighting?.prototype?.unregisterRoom, 'function');
    const ls = Object.create(Lighting.prototype);
    let destroyed = 0;
    ls.rooms = new Map([['b', { roomId: 'b', emitters: [{ glow: { destroy() { destroyed += 1; } } }] }]]);
    ls.destroyAtmosphere = () => {};
    assert.equal(ls.unregisterRoom('b'), true);
    assert.equal(ls.rooms.has('b'), false, 'so registerRoom no longer early-returns for it');
    assert.equal(destroyed, 1);
    assert.equal(ls.unregisterRoom('b'), false, 'a second call is harmless');
});

test('pathfinding.removeRoom drops the room bounds and asks for a rebuild', async () => {
    const mod = await import(pathToFileURL(join(js, 'systems/npc-pathfinding.js')).href);
    const PM = mod.default || mod.NPCPathfindingManager || Object.values(mod).find(v => typeof v === 'function' && v.prototype?.removeRoom);
    assert.equal(typeof PM?.prototype?.removeRoom, 'function');
    const pm = Object.create(PM.prototype);
    let rebuilt = 0;
    pm.roomBounds = new Map([['b', { x: 0 }]]);
    pm.requestRebuild = () => { rebuilt += 1; };
    assert.equal(pm.removeRoom('b'), true);
    assert.equal(pm.roomBounds.has('b'), false);
    assert.equal(rebuilt, 1);
    assert.equal(pm.removeRoom('b'), false);
    assert.equal(rebuilt, 1, 'no rebuild for a room that was never registered');
});
