// NPCPathfindingManager.deferRebuilds / flushRebuilds / requestRebuild (room preload, ROOM_PRELOAD_PLAN 4.3):
// a batch of previews triggers one grid rebuild, not one per room; only rebuilds a preview build causes
// are held (S2 R1 M2); a watchdog lets a held rebuild through if the batch stalls.
// Run with: node test/js/pathfinding-defer-rebuilds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis.window || {};
const { NPCPathfindingManager } = await import('../../public/break_escape/js/systems/npc-pathfinding.js');

function make(delayed = []) {
    const pm = new NPCPathfindingManager({ time: { delayedCall: (ms, fn) => delayed.push(fn) } });
    let built = 0;
    pm.buildWorldGrid = () => { built += 1; return null; };   // null: rebuildWorldGrid returns after counting
    return { pm, built: () => built, delayed };
}

test('without a batch every rebuild runs', () => {
    const { pm, built } = make();
    pm.requestRebuild({ fromPreview: true }); pm.rebuildWorldGrid();
    assert.equal(built(), 2);
});

test('a batch runs one rebuild however many previews asked for one', () => {
    const { pm, built } = make();
    pm.deferRebuilds();
    pm.requestRebuild({ fromPreview: true }); pm.requestRebuild({ fromPreview: true }); pm.requestRebuild({ fromPreview: true });
    assert.equal(built(), 0);
    pm.flushRebuilds();
    assert.equal(built(), 1);
});

test('M2: a gate, door or player-load rebuild during a batch runs at once', () => {
    const { pm, built } = make();
    pm.deferRebuilds();
    pm.rebuildWorldGrid();                          // door-gates.js, doors.js
    pm.requestRebuild({ fromPreview: false });      // the 200 ms rebuild after a player's own room load
    assert.equal(built(), 2);
    pm.requestRebuild({ fromPreview: true });
    assert.equal(built(), 2, 'the preview one is held');
    pm.flushRebuilds();
    assert.equal(built(), 3);
});

test('M2: a real rebuild during a batch also covers a held preview one', () => {
    const { pm, built } = make();
    pm.deferRebuilds();
    pm.requestRebuild({ fromPreview: true });
    pm.rebuildWorldGrid();
    pm.flushRebuilds();
    assert.equal(built(), 1, 'nothing left pending for the flush');
});

test('M2: a batch that never settles lets the held rebuild through after the watchdog', async () => {
    const { pm, built } = make();
    pm.rebuildWatchdogMs = 15;
    pm.deferRebuilds();                              // the batch hangs: flush is never called
    pm.requestRebuild({ fromPreview: true });
    assert.equal(built(), 0);
    await new Promise(r => setTimeout(r, 60));
    assert.equal(built(), 1, 'the watchdog ran it');
    pm.rebuildWorldGrid();
    assert.equal(built(), 2, 'and ordinary rebuilds were never held');
    pm.flushRebuilds();
    assert.equal(built(), 2, 'the late flush has nothing to do');
});

test('M2: the watchdog is cleared by a flush', async () => {
    const { pm, built } = make();
    pm.rebuildWatchdogMs = 15;
    pm.deferRebuilds();
    pm.requestRebuild({ fromPreview: true });
    pm.flushRebuilds();
    assert.equal(built(), 1);
    await new Promise(r => setTimeout(r, 40));
    assert.equal(built(), 1, 'no second rebuild from the timer');
});

test('nested batches rebuild only when the outer one ends', () => {
    const { pm, built } = make();
    pm.deferRebuilds(); pm.deferRebuilds();
    pm.requestRebuild({ fromPreview: true });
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
    pm.requestRebuild({ fromPreview: true });
    assert.equal(built(), 1, 'depth did not go negative');
});

test('initializeRoomPathfinding asks for a preview rebuild when the room is being previewed, a normal one otherwise', () => {
    const { pm, built, delayed } = make();
    const data = { map: { width: 10, height: 10 }, wallsLayers: [] };
    globalThis.window.roomPreload = { isPreviewing: (id) => id === 'kitchen' };
    pm.deferRebuilds();
    pm.initializeRoomPathfinding('kitchen', data, { x: 0, y: 0 });
    pm.initializeRoomPathfinding('office', data, { x: 0, y: 0 });
    assert.equal(delayed.length, 2);
    delayed[0]();
    assert.equal(built(), 0, 'the previewed room: held');
    delayed[1]();
    assert.equal(built(), 1, 'the player-loaded room: now');
    pm.flushRebuilds();
    assert.equal(built(), 1, 'the player-loaded rebuild covered the held one');
    delete globalThis.window.roomPreload;
});
