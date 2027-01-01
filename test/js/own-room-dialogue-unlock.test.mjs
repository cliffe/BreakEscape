// Own rooms: a dialogue unlock (the chat's own unlock_door tag and the ink-tag bridge) of a room
// behind an ownRoom gate never earns it on the page. The server refuses with 403 own_room; the
// door sprite stays locked, window.unlockDoor is never called, gameScenario keeps the room locked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

globalThis.window = globalThis.window || globalThis;
const { default: bridge } = await imp('systems/npc-game-bridge.js');
const { default: PersonChatConversation } = await imp('minigames/person-chat/person-chat-conversation.js');

const ROOM = 'guest_room';

function world({ answer, ownRoom = true, earned = false }) {
    const calls = { unlockDoor: 0, alerts: [], events: [] };
    const sprite = { doorProperties: { connectedRoom: ROOM, locked: true } };
    window.rooms = { hall: { doorSprites: [sprite] } };
    window.gameScenario = { rooms: { hall: {}, [ROOM]: { locked: true } } };
    window.eventDispatcher = { emit: (n, d) => calls.events.push([n, d]) };
    window.gameAlert = (...a) => calls.alerts.push(a);
    window.breakEscapeConfig = { gameId: 7 };
    window.unlockDoor = () => { calls.unlockDoor += 1; sprite.doorProperties.locked = false; };
    window.currentConversationNPCId = 'amira';
    window.doorGates = { isOwnRoom: (id) => ownRoom && id === ROOM, isEarned: () => earned };
    window.ApiClient = {
        async unlock() {
            if (answer === 'refused') {
                const err = new Error('HTTP 403');
                err.status = 403;
                err.body = { success: false, reason: 'own_room' };
                throw err;
            }
            return answer;
        }
    };
    return { calls, sprite };
}

function chat() {
    const c = Object.create(PersonChatConversation.prototype);
    c.npc = { id: 'amira' };
    c.findAllDoorSprites = (id) => (window.rooms.hall.doorSprites.filter((s) => s.doorProperties.connectedRoom === id));
    return c;
}

test('chat tag: a refused own-room unlock leaves the door shut and earns nothing', async () => {
    const w = world({ answer: 'refused' });
    await chat().handleUnlockDoor(ROOM);
    assert.equal(w.calls.unlockDoor, 0);
    assert.equal(w.sprite.doorProperties.locked, true);
    assert.equal(window.gameScenario.rooms[ROOM].locked, true);
    assert.ok(w.calls.alerts.length >= 1, 'the player is told it failed');
});

test('chat tag: even a success answer does not earn an unearned own room', async () => {
    const w = world({ answer: { success: true, type: 'door', roomData: { objects: [] } } });
    await chat().handleUnlockDoor(ROOM);
    assert.equal(w.calls.unlockDoor, 0);
    assert.equal(w.sprite.doorProperties.locked, true);
});

test('chat tag: a plain locked room still opens on success (unchanged)', async () => {
    const w = world({ answer: { success: true, type: 'door', roomData: { objects: [] } }, ownRoom: false });
    await chat().handleUnlockDoor(ROOM);
    assert.equal(w.calls.unlockDoor, 1);
});

test('bridge (ink tag): a refused own-room unlock flips nothing and emits no unlock event', async () => {
    const w = world({ answer: 'refused' });
    const result = await bridge.unlockDoor(ROOM);
    assert.equal(result.success, false);
    assert.equal(w.sprite.doorProperties.locked, true);
    assert.equal(window.gameScenario.rooms[ROOM].locked, true);
    assert.equal(w.calls.events.filter(([n]) => n === 'door_unlocked_by_npc').length, 0);
});

test('bridge (ink tag): a success answer on an unearned own room still flips no lock', async () => {
    const w = world({ answer: { success: true, type: 'door' } });
    await bridge.unlockDoor(ROOM);
    assert.equal(w.sprite.doorProperties.locked, true);
    assert.equal(window.gameScenario.rooms[ROOM].locked, true);
});
