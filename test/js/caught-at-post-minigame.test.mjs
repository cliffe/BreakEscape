// npc_caught_at_post (office life): the live engine world's playerAtPost counts a minigame only
// when it is open on the returning NPC's own post object. The player's phone, notes or a lock
// elsewhere does not catch them; standing near the post still does (the radius rule in
// NPCNeedsSystem._checkCaught). Pins the rule BE0 settled on 20 Dec (backlog "_checkCaught option 2").
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngineWorld } from '../../public/break_escape/js/systems/npc-needs.js';

const HOME = { objectId: 'clerk_pc', roomId: 'office', x: 200, y: 200 };

function atPost({ playerAt = { x: 600, y: 200 }, room = 'office', params } = {}) {
    global.window = {
        player: { x: playerAt.x, y: playerAt.y, body: { center: playerAt } },
        currentPlayerRoom: room,
        MinigameFramework: params === undefined ? {} : { currentMinigame: { params } }
    };
    return createEngineWorld().playerAtPost('clerk', HOME);
}

test('a minigame on her post object counts, however it names the object', () => {
    assert.equal(atPost({ params: { objectId: 'clerk_pc' } }).inMinigame, true);
    assert.equal(atPost({ params: { itemId: 'clerk_pc' } }).inMinigame, true);
    assert.equal(atPost({ params: { lockable: { scenarioData: { id: 'clerk_pc' } } } }).inMinigame, true);
    assert.equal(atPost({ params: { sprite: { objectId: 'clerk_pc' } } }).inMinigame, true);
});

test('the player\'s own phone or notes, beyond the radius, do not count', () => {
    for (const params of [
        { phoneId: 'player_phone', npcIds: ['clerk'] },
        { title: 'Notes', notes: [{ text: 'x' }] },
        { lockable: { scenarioData: { id: 'other_cabinet' } } },
        { itemId: 'other_pc' }
    ]) {
        const p = atPost({ params });
        assert.equal(p.inMinigame, false, JSON.stringify(params));
        assert.ok(p.distance > 48, 'player is beyond the 1.5-tile radius');
    }
});

test('no minigame open: inMinigame false; distance still measured for the radius rule', () => {
    const near = atPost({ playerAt: { x: 210, y: 205 } });
    assert.equal(near.inMinigame, false);
    assert.ok(near.distance < 48, 'inside the radius: _checkCaught catches on distance as before');
    const far = atPost({});
    assert.equal(far.distance, 400);
});

test('another room: no distance, and a minigame elsewhere still does not count', () => {
    const p = atPost({ room: 'kitchen', params: { itemId: 'kettle' } });
    assert.equal(p.distance, null);
    assert.equal(p.inMinigame, false);
});
