// NPCPathfindingManager.deferRebuilds / flushRebuilds (room preload, ROOM_PRELOAD_PLAN 4.3):
// a batch of previews triggers one grid rebuild, not one per room.
// Run with: node test/js/pathfinding-defer-rebuilds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis.window || {};
const { NPCPathfindingManager } = await import('../../public/break_escape/js/systems/npc-pathfinding.js');

function make() {
    const pm = new NPCPathfindingManager({ time: { delayedCall() {} } });
    let built = 0;
    pm.buildWorldGrid = () => { built += 1; return null; };   // null: rebuildWorldGrid returns after counting
    return { pm, built: () => built };
}

test('without a batch every rebuild runs', () => {
    const { pm, built } = make();
    pm.rebuildWorldGrid(); pm.rebuildWorldGrid();
    assert.equal(built(), 2);
});

test('a batch runs one rebuild however many were asked for', () => {
    const { pm, built } = make();
    pm.deferRebuilds();
    pm.rebuildWorldGrid(); pm.rebuildWorldGrid(); pm.rebuildWorldGrid();
    assert.equal(built(), 0);
    pm.flushRebuilds();
    assert.equal(built(), 1);
});

test('nested batches rebuild only when the outer one ends', () => {
    const { pm, built } = make();
    pm.deferRebuilds(); pm.deferRebuilds();
    pm.rebuildWorldGrid();
    pm.flushRebuilds();
    assert.equal(built(), 0);
    pm.flushRebuilds();
    assert.equal(built(), 1);
});

test('a flush with nothing pending rebuilds nothing, and an extra flush is harmless', () => {
    const { pm, built } = make();
    pm.deferRebuilds();
    pm.flushRebuilds();
    pm.flushRebuilds();
    assert.equal(built(), 0);
    pm.rebuildWorldGrid();
    assert.equal(built(), 1, 'depth did not go negative');
});

test('an exception between defer and flush still flushes when the caller uses finally', () => {
    const { pm, built } = make();
    assert.throws(() => {
        pm.deferRebuilds();
        try { pm.rebuildWorldGrid(); throw new Error('boom'); } finally { pm.flushRebuilds(); }
    });
    assert.equal(built(), 1);
    pm.rebuildWorldGrid();
    assert.equal(built(), 2, 'no longer deferred');
});
