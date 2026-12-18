// Room preload: objects in a dormant (previewed) room are invisible to the needs system, as if the
// room had not loaded yet; on wake they appear as a fresh room load. Proof-103 run 5: a dormant
// kitchen copier counted as a live print producer when the office copier was off.
// Run with: bin/test-js test/js/npc-needs-dormant-objects.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngineWorld, NPCNeedsSystem } from '../../public/break_escape/js/systems/npc-needs.js';
import { resolveNearTarget } from '../../public/break_escape/js/systems/npc-sight-challenge.js';

function sprite(id, roomId, x, y, sd = {}) {
    return { objectId: id, roomId, x, y, width: 16, height: 16, displayWidth: 16, displayHeight: 16, originX: 0, originY: 0,
        visible: true, active: true, scenarioData: { id, ...sd } };
}

// An office (copier switched off) and a kitchen with its own copier and a reveal slot. `dormant` is
// the live set the fake roomDormancy answers from.
function setup({ dormant = ['kitchen'] } = {}) {
    const dormantSet = new Set(dormant);
    const aff = { satisfies: 'print', useSeconds: 5 };
    const win = {
        rooms: {
            office: { position: { x: 0, y: 0 }, objects: {
                office_copier: sprite('office_copier', 'office', 100, 100, { type: 'photocopier1', offWhen: 'office_copier_off', affordance: aff }) } },
            kitchen: { position: { x: -320, y: 0 },
                doorSprites: [{ x: -300, y: 20, active: true, doorProperties: { roomId: 'kitchen', connectedRoom: 'pantry', direction: 'north', worldX: -300, worldY: 20, open: false, locked: false } }],
                objects: {
                    kitchen_copier: sprite('kitchen_copier', 'kitchen', -200, 100, { type: 'photocopier1', affordance: aff }),
                    kitchen_out_a: sprite('kitchen_out_a', 'kitchen', -190, 110, { type: 'notes1', outputOf: 'kitchen_copier', revealOnGlobal: 'kitchen_out_a_shown', needsTag: 'printout' }) } }
        },
        gameState: { globalVariables: { office_copier_off: true } },
        gameScenario: {},
        roomDormancy: { isAwake: (id) => !!win.rooms[id] && !dormantSet.has(id) },
        npcManager: { npcs: new Map() },
        pathfindingManager: { findNearestWalkableWorldCell: (x, y) => ({ x, y }) }
    };
    return { win, wake: (id) => dormantSet.delete(id) };
}
function withWindow(win, fn) {
    const prev = globalThis.window;
    globalThis.window = win;
    try { return fn(); } finally { if (prev === undefined) delete globalThis.window; else globalThis.window = prev; }
}

test('print: with the office copier off and only the kitchen copier on, a dormant kitchen blocks the print; after wake it prints there', () => {
    const { win, wake } = setup();
    withWindow(win, () => {
        const w = createEngineWorld();
        const sys = new NPCNeedsSystem(w, { seed: 'dormant', manualClock: true });
        const list = ['office_copier', 'kitchen_copier'];
        assert.equal(w.getObject('kitchen_copier'), null, 'a dormant copier is unknown to the world');
        const before = sys._pickProducer(list);
        assert.equal(before.producerId, null, 'no producer: print_blocked, as with the kitchen not loaded');
        wake('kitchen');
        const after = sys._pickProducer(list);
        assert.equal(after.producerId, 'kitchen_copier');
        assert.deepEqual(after.skipped, ['office_copier']);
    });
});

test('adapter: findSprite-backed lookups, listObjects and roomIds skip a dormant room and show it again on wake', () => {
    const { win, wake } = setup();
    withWindow(win, () => {
        const w = createEngineWorld();
        assert.deepEqual(w.roomIds(), ['office'], 'a fresh id appears at wake: the needs system sees a room load');
        assert.deepEqual(w.listObjects().map(o => o.id), ['office_copier']);
        assert.equal(w.getObject('kitchen_out_a'), null);
        assert.equal(w.getObject('office_copier').id, 'office_copier');
        wake('kitchen');
        assert.deepEqual(w.roomIds().sort(), ['kitchen', 'office']);
        assert.ok(w.listObjects().some(o => o.id === 'kitchen_copier'));
        assert.equal(w.getObject('kitchen_out_a').slot, true);
    });
});

test('adapter: reveal slots of a dormant producer are not found; stowRevealedSlots and leftBehindItems skip the room', () => {
    const { win, wake } = setup();
    win.gameState.globalVariables.kitchen_out_a_shown = true;
    win.rooms.kitchen.objects.kitchen_out_a.scenarioData.owner = 'tom';
    withWindow(win, () => {
        const w = createEngineWorld();
        assert.deepEqual(w.revealOutput('kitchen_copier', 'tom'), {}, 'nothing revealed on a dormant tray');
        assert.equal(win.gameState.globalVariables.kitchen_out_a_shown, true, 'the dormant slot was not touched');
        assert.deepEqual(w.stowRevealedSlots(['kitchen']), []);
        assert.deepEqual(w.leftBehindItems('tom'), []);
        wake('kitchen');
        assert.deepEqual(w.stowRevealedSlots(['kitchen']), ['kitchen_out_a'], 'on wake it is filed like any room load');
    });
});

test('adapter: knownRoomDoor ignores doors held by a dormant room', () => {
    const { win, wake } = setup();
    win.npcManager.npcs.set('tom', { _sprite: { body: { center: { x: 100, y: 120 } } } });
    win.npcBehaviorManager = { getBehavior: () => ({ roomId: 'office', sprite: { body: { center: { x: 100, y: 120 } } } }) };
    win.doorGates = { isGate: () => false, groupAtPosition: () => null };
    win.pathfindingManager.findWorldPath = (sx, sy, ex, ey, cb) => cb([{ x: ex, y: ey }]);
    win.pathfindingManager.worldPathfinder = { enableSync() {}, disableSync() {} };
    win.pathfindingManager.worldGridBounds = { minX: -400, minY: 0, cols: 64, rows: 32, step: 32 };
    withWindow(win, () => {
        const w = createEngineWorld();
        assert.equal(w.knownRoomDoor('tom', 'pantry'), null, 'the kitchen is dormant: its door is not known');
        wake('kitchen');
        assert.equal(w.knownRoomDoor('tom', 'pantry')?.fromRoom, 'kitchen');
    });
});

test('resolveNearTarget: an object or door in a dormant room is not on the map until it wakes', () => {
    const { win, wake } = setup();
    withWindow(win, () => {
        assert.equal(resolveNearTarget({ type: 'object', id: 'kitchen_copier' }), null);
        assert.equal(resolveNearTarget({ type: 'door', id: 'pantry' }), null);
        assert.deepEqual(resolveNearTarget({ type: 'object', id: 'office_copier' }), { x: 100, y: 100 });
        wake('kitchen');
        assert.deepEqual(resolveNearTarget({ type: 'object', id: 'kitchen_copier' }), { x: -200, y: 100 });
        assert.ok(resolveNearTarget({ type: 'door', id: 'pantry' }));
    });
});

test('no roomDormancy (plain game or old harness): every loaded room counts, as before', () => {
    const { win } = setup();
    delete win.roomDormancy;
    withWindow(win, () => {
        const w = createEngineWorld();
        assert.deepEqual(w.roomIds().sort(), ['kitchen', 'office']);
        assert.equal(w.getObject('kitchen_copier').id, 'kitchen_copier');
    });
});
