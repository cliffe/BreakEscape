// ca20 E2: a player-owned laptop's presence (notArrived -> present -> away), carried, reload.
// Run with: bin/test-js test/js/workstation-state-player.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { WorkstationState, ownerOf, isWorkstation, isPlayerOwned } from '../../public/break_escape/js/systems/workstation-state.js';
import { workstationIndicators, screenAnchor, SCREEN_ANCHORS } from '../../public/break_escape/js/systems/lighting.js';

function rig({ objects, dist = { player_laptop: null }, globals = {} } = {}) {
    const objs = objects || [{ id: 'player_laptop', workstation: true, playerOwned: true, playerLeaveRadius: 3 }];
    const emitted = []; const handlers = {};
    const g = { ...globals };
    const env = {
        objects: () => objs, npcs: () => [],
        on: (p, cb) => { handlers[p] = cb; },
        emit: (n, d) => emitted.push([n, d, { ...g }]),
        setGlobal: (k, v) => { g[k] = v; },
        globals: () => g,
        playerDistanceTiles: (id) => dist[id]
    };
    const ws = new WorkstationState(env).install();
    return { ws, emitted, handlers, g, dist, objs };
}
const names = (e) => e.map(x => x[0]);

test('player-owned is its own field: ownerOf stays null, no NPC path sees it', () => {
    const d = { id: 'player_laptop', workstation: true, playerOwned: true };
    assert.equal(isPlayerOwned(d), true);
    assert.equal(isPlayerOwned({ id: 'x', workstation: true }), false);
    assert.equal(ownerOf(d), null);
    assert.equal(isWorkstation(d), true);
    const r = rig();
    assert.deepEqual(r.ws._stationsOf('player'), []);
});

test('revealed while far away, then first approach: no event', () => {
    const r = rig({ dist: { player_laptop: 12 } });
    r.ws.tick(0); r.ws.tick(1);
    assert.deepEqual(r.emitted, []);
    r.dist.player_laptop = 2; r.ws.tick(2);
    assert.deepEqual(r.emitted, []);
    assert.equal(r.ws.player.get('player_laptop'), 'present');
});

test('leave open: owner_away is written before the left event, reason walked_away', () => {
    const r = rig({ dist: { player_laptop: 1 } });
    r.ws.tick(0);
    r.dist.player_laptop = 6; r.ws.tick(1);
    assert.deepEqual(names(r.emitted), ['workstation_owner_left:player_laptop']);
    const [, data, globalsAtEmit] = r.emitted[0];
    assert.deepEqual(data, { objectId: 'player_laptop', ownerId: 'player', screenLocked: false, reason: 'walked_away' });
    assert.equal(globalsAtEmit.player_laptop_owner_away, true);
    r.ws.tick(2);
    assert.equal(r.emitted.length, 1, 'written only on a change');
});

test('lock, return (stays locked), leave again carries screenLocked true', () => {
    const r = rig({ dist: { player_laptop: 1 } });
    r.ws.tick(0);
    r.g.player_laptop_screen_locked = true;
    r.dist.player_laptop = 9; r.ws.tick(1);
    assert.equal(r.emitted[0][1].screenLocked, true);
    r.dist.player_laptop = 1; r.ws.tick(2);
    assert.equal(r.emitted[1][0], 'workstation_owner_returned:player_laptop');
    assert.equal(r.g.player_laptop_owner_away, false);
    assert.equal(r.g.player_laptop_screen_locked, true, 'returning does not unlock');
    r.dist.player_laptop = 9; r.ws.tick(3);
    assert.equal(r.emitted[2][1].screenLocked, true);
});

test('carried: no leave event; dropped and left: leaves from present', () => {
    const r = rig({ dist: { player_laptop: 1 } });
    r.ws.tick(0);
    r.handlers['item_picked_up:*']({ itemId: 'player_laptop' });
    r.dist.player_laptop = 30; r.ws.tick(1);
    assert.deepEqual(r.emitted, []);
    r.handlers['item_dropped:*']({ objectId: 'player_laptop' });
    r.dist.player_laptop = 1; r.ws.tick(2);
    r.dist.player_laptop = 8; r.ws.tick(3);
    assert.deepEqual(names(r.emitted), ['workstation_owner_left:player_laptop']);
    r.handlers['item_picked_up:*']({ itemId: 'something_else' });
    assert.equal(r.ws.carried.has('something_else'), false);
});

test('reload while far away or after a locked leave: no event, starts notArrived', () => {
    const r = rig({ dist: { player_laptop: 1 }, globals: { player_laptop_owner_away: true, player_laptop_screen_locked: true } });
    assert.equal(r.g.player_laptop_owner_away, false, 'the reload reset publishes both false');
    r.dist.player_laptop = 15; r.ws.tick(0);
    assert.deepEqual(r.emitted, []);
    assert.equal(r.ws.player.get('player_laptop'), 'notArrived');
});

test('a hidden or unloaded laptop (null distance) goes back to notArrived', () => {
    const r = rig({ dist: { player_laptop: 1 } });
    r.ws.tick(0);
    r.dist.player_laptop = null; r.ws.tick(1);
    r.dist.player_laptop = 20; r.ws.tick(2);
    assert.deepEqual(r.emitted, []);
});

test('presence runs with no NPC stations and no idle clocks', () => {
    const r = rig({ dist: { player_laptop: 1 } });
    assert.equal(r.ws.idle.size, 0);
    r.ws.tick(0);
    r.dist.player_laptop = 9; r.ws.tick(1);
    assert.equal(r.emitted.length, 1);
});

test('lighting: the laptop gets the indicator pair and a laptop1 anchor; NPC rules unchanged', () => {
    const d = { id: 'player_laptop', workstation: true, playerOwned: true };
    assert.equal(workstationIndicators(d, [], { key: 'laptop1' }).length, 2);
    assert.equal(workstationIndicators({ id: 'pc', workstation: true }, []).length, 0, 'no owner, not player-owned: none');
    assert.ok(SCREEN_ANCHORS.laptop1);
    assert.deepEqual(screenAnchor('laptop1', {}), { offsetX: SCREEN_ANCHORS.laptop1[0], offsetY: SCREEN_ANCHORS.laptop1[1] });
});

test('reload keeps the player laptop locked (loaded object): presence resets, lock stays', () => {
    const r = rig({ globals: { player_laptop_screen_locked: true, player_laptop_owner_away: true } });
    r.ws.resetGlobals();
    assert.equal(r.g.player_laptop_screen_locked, true, 'the lock the player left it in survives');
    assert.equal(r.g.player_laptop_owner_away, false, 'presence is reset: the player respawns elsewhere');
});

test('reload keeps the lock of a player laptop in a room not loaded yet (marked by tickPlayer), but still resets an NPC station', () => {
    // First session: the player is near the laptop, so tickPlayer marks it as the player's
    const first = rig({ dist: { player_laptop: 1 } });
    first.ws.tick(1);
    assert.equal(first.g.player_laptop_player_owned, true, 'marked once, in the saved globals');
    first.ws.tick(2);
    assert.equal(first.emitted.length, 0, 'marking raises no events and is not rewritten');
    // After the reload the bootstrap has no objects for the café, only the saved globals
    const saved = { ...first.g, player_laptop_screen_locked: true, player_laptop_owner_away: true, desk_pc_owner_away: true, desk_pc_screen_locked: true };
    const second = rig({ objects: [], globals: saved });
    assert.equal(second.g.player_laptop_screen_locked, true, 'player laptop lock kept');
    assert.equal(second.g.player_laptop_owner_away, false);
    assert.equal(second.g.desk_pc_screen_locked, false, 'an NPC station is still reset by name');
    assert.equal(second.g.desk_pc_owner_away, false);
});
