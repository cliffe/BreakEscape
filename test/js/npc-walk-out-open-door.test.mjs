// walkOut `openDoor: true` (opt-in): a walk-out to a tile in a lockless room the player has not opened
// yet runs the walker's own load-only handshake (doors.js openRoomForNpc), walks to the door, opens it
// and carries on to the tile. Without the key, a locked door, or a refused handshake: as before
// (fade in place without the key or behind a locked door; doorway fade when the keyed load fails).
import test from 'node:test';
import assert from 'node:assert/strict';

import { world, flush } from './helpers/npc-walk-world.mjs';

const TILE = { room: 'dock', x: 3, y: 5 };   // world (416, 160): out of the 300 px view

function refusingWorld(opts = {}) {
    const w = world({ dockLoaded: false, closed: true, ...opts });
    w.refuseUntilOpened = true;   // GET /room is 403 until the lockless door's handshake has run
    w.calls = [];
    w.openRoomForNpc = async (s, id, o) => { w.calls.push(o); w.roomOpened = true; return { ok: true, why: 'loaded' }; };
    return w;
}

async function settle(n = 40) { for (let i = 0; i < n; i++) await flush(); }

test('no key: a walk-out to a tile in an unopened room fades in place and never runs the handshake (unchanged)', async () => {
    const w = refusingWorld();
    const b = w.addNpc('eddie', { visible: true });
    const p = w.manager.walkNPCOut('eddie', { to: TILE, endInView: 'x' });
    await settle();
    assert.equal(w.calls.length, 0, 'no handshake without the key');
    assert.equal(b.moves.length, 0, 'no walk: fades where he stands');
    assert.equal(await p, 'faded');
});

test('openDoor: handshake once (loadOnly), walk to the door, open it, carry on to the tile', async () => {
    const w = refusingWorld();
    const b = w.addNpc('eddie', { visible: true });
    const p = w.manager.walkNPCOut('eddie', { to: TILE, openDoor: true });
    await settle();
    assert.deepEqual(w.calls, [{ loadOnly: true }], 'one load-only handshake');
    assert.ok(w.rooms.dock, 'the far room loaded after the handshake');
    assert.deepEqual(w.opened, [], 'door still shut at planning time');
    // First leg: up to the shut door
    assert.ok(b.moves.length >= 1);
    b.arrive();
    assert.deepEqual(w.opened, ['eddie'], 'the walker opened the door');
    assert.equal(w.doorSprite.doorProperties.open, true);
    const mv = b.moves.at(-1);
    assert.deepEqual([mv.x, mv.y], [416, 160], 'then walks on to the authored tile');
    b.sprite.body.reset(416, 160 - 16);
    b.roomId = 'dock';
    b.arrive({ x: 416, y: 160 });
    assert.equal(await p, 'walked');
});

test('openDoor with endInView: hands over at the tile, as without the key once the room is loaded', async () => {
    const w = refusingWorld({ closed: false });
    w.npcManager.callConditionHolds = () => true;
    const b = w.addNpc('eddie', { visible: true });
    const p = w.manager.walkNPCOut('eddie', { to: TILE, openDoor: true, endInView: 'phase == 1' });
    await settle();
    assert.equal(w.calls.length, 1);
    const mv = b.moves.at(-1);
    assert.deepEqual([mv.x, mv.y], [416, 160]);
    b.arrive({ x: 416, y: 160 });
    assert.equal(await p, 'handover');
});

test('openDoor: a door locked for the player never runs the handshake (fade in place, as today)', async () => {
    const w = refusingWorld({ locked: true, closed: false });
    const b = w.addNpc('eddie', { visible: true });
    const p = w.manager.walkNPCOut('eddie', { to: TILE, openDoor: true });
    await settle();
    assert.equal(w.calls.length, 0);
    assert.equal(b.moves.length, 0);
    assert.equal(await p, 'faded');
});

test('openDoor: a refused handshake walks to the doorway and fades there, never in place', async () => {
    const w = refusingWorld();
    w.openRoomForNpc = async (s, id, o) => { w.calls.push(o); return { ok: false, why: 'server' }; };
    const b = w.addNpc('eddie', { visible: true });
    const p = w.manager.walkNPCOut('eddie', { to: TILE, openDoor: true });
    await settle();
    assert.equal(w.calls.length, 1);
    const mv = b.moves.at(-1);
    assert.equal(mv.x, 320, 'walks to the doorway mouth');
    assert.deepEqual(w.opened, [], 'no door opened into a room that did not load');
    b.arrive({ x: 320, y: 160 });
    assert.equal(await p, 'faded');
});

test('openDoor: a throwing handshake does not crash or strand the walker', async () => {
    const w = refusingWorld();
    w.openRoomForNpc = async () => { throw new Error('boom'); };
    const b = w.addNpc('eddie', { visible: true });
    const p = w.manager.walkNPCOut('eddie', { to: TILE, openDoor: true });
    await settle();
    b.arrive();
    assert.equal(await p, 'faded');
});

test('openDoor with a room id: the named unopened room is opened by handshake, then walked through', async () => {
    const w = refusingWorld({ closed: false });
    const b = w.addNpc('eddie', { visible: true });
    const p = w.manager.walkNPCOut('eddie', { to: 'dock', openDoor: true });
    await settle();
    assert.deepEqual(w.calls, [{ loadOnly: true }]);
    assert.ok(b.moves.at(-1).x >= 348, 'heads for an out-of-view cell in the dock');
    b.sprite.body.reset(360, 160 - 16);
    b.roomId = 'dock';
    w.manager._walkTick(0, {});
    assert.equal(await p, 'walked');
});

test('no key with a room id: no handshake, doorway fade (unchanged)', async () => {
    const w = refusingWorld({ closed: false });
    const b = w.addNpc('eddie', { visible: true });
    const p = w.manager.walkNPCOut('eddie', { to: 'dock' });
    await settle();
    assert.equal(w.calls.length, 0);
    b.arrive();
    assert.equal(await p, 'faded');
});

for (const to of [TILE, 'dock']) {
    test(`openDoor: a handshake refused after the room loaded (a gate) fades in the doorway, not at the shut door (${typeof to === 'string' ? 'room id' : 'tile'})`, async () => {
        const w = refusingWorld({ closed: true });
        w.openRoomForNpc = async (s, id, o) => { w.calls.push(o); w.roomOpened = true; return { ok: false, why: 'gate' }; };
        const b = w.addNpc('eddie', { visible: true });
        const p = w.manager.walkNPCOut('eddie', { to, openDoor: true });
        await settle();
        assert.equal(w.calls.length, 1);
        assert.equal(b.moves.at(-1).x, 320, 'heads for the doorway mouth');
        b.arrive({ x: 320, y: 160 });
        assert.deepEqual(w.opened, [], 'the shut door is not opened');
        assert.equal(await p, 'faded');
    });
}
