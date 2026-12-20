// Room preload R5 m1: walkNPCOut on an NPC in a dormant preview room takes the same instant path a plain
// game takes for an NPC in an unloaded room (hide at once, npc_left how 'instant'), with no walk, no door
// opened and nothing woken. A walk-in from a dormant room is unchanged (it still walks and ticks).
// m01 R6: off camera only. A dormant walker on camera fades where it stands instead (npc-walk-hide-cancel).
// Real installNpcWalk (stub world helper). Run with: node test/js/npc-walk-dormant-out.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, flush } from './helpers/npc-walk-world.mjs';

const left = (w, id) => w.emits.filter(e => e.name === `npc_left:${id}`);
const OFF_CAMERA = { x: 2000, y: 2000, width: 300, height: 320 };   // a dormant preview room is normally off screen

test('out-walk from a dormant room: instant hide, npc_left instant, no walk, no door, no wake', async () => {
    const w = world({ closed: true, view: OFF_CAMERA });
    const b = w.addNpc('guard', { visible: true });
    w.dormant.add('guard');
    const how = await w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    assert.equal(how, 'instant');
    assert.equal(w.manager.walks.has('guard'), false, 'no walk object, so the behaviour loop has nothing to tick');
    assert.equal(b.moves.length, 0, 'no movement ordered');
    assert.deepEqual(w.opened, [], 'no door opened');
    assert.equal(w.emits.filter(e => e.name === 'door_opened_by_npc').length, 0, 'nothing to wake the room');
    assert.equal(b.sprite.visible, false);
    assert.equal(w.visibility.get('guard'), false);
    assert.equal(left(w, 'guard').length, 1);
    assert.deepEqual(left(w, 'guard')[0].data, { npcId: 'guard', to: 'dock', how: 'instant' });
});

test('same state and events as the plain path for an unloaded NPC (no behaviour registered)', async () => {
    const dormant = world({ closed: true, view: OFF_CAMERA });
    dormant.addNpc('guard', { visible: true });
    dormant.dormant.add('guard');
    await dormant.manager.walkNPCOut('guard', { to: 'dock' });
    const plain = world({ closed: true });
    plain.addNpc('guard', { visible: true });
    plain.manager.behaviors.delete('guard');   // plain game: the unloaded NPC has no behaviour
    await plain.manager.walkNPCOut('guard', { to: 'dock' });
    assert.deepEqual(dormant.emits, plain.emits, 'same events');
    assert.equal(dormant.visibility.get('guard'), plain.visibility.get('guard'));
    assert.equal(dormant.syncs, plain.syncs);
    assert.deepEqual(dormant.opened, plain.opened);
});

test('a live (non-dormant) NPC still walks out through the door as before', async () => {
    const w = world({ closed: true });
    const b = w.addNpc('guard', { visible: true });
    const p = w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    assert.equal(w.manager.walks.get('guard')?.dir, 'out');
    assert.ok(b.moves.length > 0, 'walks to the exit');
    b.arrive();
    p.catch(() => {});
});

test('a walk-in from a dormant room still walks (its walk object stays for the behaviour loop)', async () => {
    const w = world();
    const b = w.addNpc('guard');
    w.dormant.add('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    assert.equal(w.manager.walks.get('guard')?.dir, 'in');
    assert.ok(b.moves.length > 0);
    b.arrive({ x: 160, y: 160 });
    assert.equal(await p, 'walked');
});
