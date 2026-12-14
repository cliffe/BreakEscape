// E1 (m04): hostileInPlayerRoom, the pure test behind the ink external hostile_in_player_room(who).
// A chasing hostile updates only its behaviour record's room, so the room comes from there.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'hostile-in-room-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('minigames/phone-chat/phone-chat-conversation.js', 'phone-chat-conversation.mjs',
    (s) => s.replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
globalThis.window = {};
const { hostileInPlayerRoom } = await import(pathToFileURL(join(dir, 'phone-chat-conversation.mjs')).href);

function world({ npcs, rooms = {}, hostile = [], ko = [] }) {
    return {
        npcs,
        behaviors: { getBehavior: (id) => (id in rooms ? { roomId: rooms[id] } : null) },
        hostileSystem: { isNPCHostile: (id) => hostile.includes(id), isNPCKO: (id) => ko.includes(id) },
    };
}
const guard = (extra = {}) => ({ id: 'g1', roomId: 'hall_a', ...extra });

test('hostile whose behaviour room is the player room (authored room differs): true', () => {
    const w = world({ npcs: [guard()], rooms: { g1: 'hall_b' }, hostile: ['g1'] });
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'hall_b', who: '' }), true);
});

test('player in another room: false', () => {
    const w = world({ npcs: [guard()], rooms: { g1: 'hall_b' }, hostile: ['g1'] });
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'hall_a', who: '' }), false);
});

test('knocked out: false', () => {
    const w = world({ npcs: [guard()], rooms: { g1: 'hall_b' }, hostile: ['g1'], ko: ['g1'] });
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'hall_b', who: '' }), false);
});

test('non-hostile NPC in the room: false', () => {
    const w = world({ npcs: [guard()], rooms: { g1: 'hall_b' } });
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'hall_b', who: '' }), false);
});

test('hidden hostile: false (isVisible false, and initiallyHidden never revealed)', () => {
    const a = world({ npcs: [guard({ isVisible: false })], rooms: { g1: 'hall_b' }, hostile: ['g1'] });
    assert.equal(hostileInPlayerRoom({ ...a, playerRoom: 'hall_b', who: '' }), false);
    const b = world({ npcs: [guard({ behavior: { initiallyHidden: true } })], rooms: { g1: 'hall_b' }, hostile: ['g1'] });
    assert.equal(hostileInPlayerRoom({ ...b, playerRoom: 'hall_b', who: '' }), false);
    const c = world({ npcs: [guard({ behavior: { initiallyHidden: true }, isVisible: true })], rooms: { g1: 'hall_b' }, hostile: ['g1'] });
    assert.equal(hostileInPlayerRoom({ ...c, playerRoom: 'hall_b', who: '' }), true, 'a revealed hunter counts');
});

test('who names one NPC: only that one counts', () => {
    const w = world({
        npcs: [guard(), { id: 'g2', roomId: 'hall_c' }],
        rooms: { g1: 'hall_b', g2: 'hall_c' }, hostile: ['g1', 'g2'],
    });
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'hall_b', who: 'g2' }), false, 'g2 is elsewhere');
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'hall_b', who: 'g1' }), true, 'g1 is here');
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'hall_b', who: '' }), true);
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'hall_b', who: 'nobody' }), false);
});

test('no behaviour record: falls back to the NPC data roomId', () => {
    const w = world({ npcs: [guard()], hostile: ['g1'] });
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'hall_a', who: '' }), true);
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'hall_b', who: '' }), false);
});

test('missing managers or arguments: false, no throw', () => {
    assert.equal(hostileInPlayerRoom(), false);
    assert.equal(hostileInPlayerRoom({ playerRoom: 'r', who: '' }), false);
    const w = world({ npcs: [guard()], hostile: ['g1'] });
    assert.equal(hostileInPlayerRoom({ ...w, hostileSystem: null, playerRoom: 'hall_a' }), false);
    assert.equal(hostileInPlayerRoom({ ...w, behaviors: null, playerRoom: 'hall_a' }), false);
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: undefined }), false);
    assert.equal(hostileInPlayerRoom({ ...w, hostileSystem: { isNPCHostile: () => { throw new Error('x'); } }, playerRoom: 'hall_a' }), false);
});

// Follow-up 1: the room is read from where the NPC stands at the moment of the call
test('behaviour room is stale but the NPC has just crossed into the player room: true', () => {
    const roomBounds = new Map([
        ['mid', { worldX: 0, worldY: 0, mapWidth: 10, mapHeight: 10 }],
        ['east', { worldX: 320, worldY: 0, mapWidth: 10, mapHeight: 10 }],
    ]);
    const pos = { x: 400, y: 50 };
    const behavior = { roomId: 'east', npcBodyPos: () => pos };
    const w = { npcs: [guard({ roomId: 'east' })], hostileSystem: { isNPCHostile: () => true, isNPCKO: () => false },
        behaviors: { getBehavior: () => behavior }, roomBounds };
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'mid', who: '' }), false, 'still in east');
    pos.x = 300; // crosses the door between the two evaluations; behaviour.roomId has not updated
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'mid', who: '' }), true, 'now in mid');
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'east', who: '' }), false);
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'mid', who: 'g1' }), true);
});

test('hostile turning calm or being knocked out between two calls changes the answer', () => {
    const state = { hostile: true, ko: false };
    const w = { npcs: [guard()], behaviors: { getBehavior: () => ({ roomId: 'hall_b' }) },
        hostileSystem: { isNPCHostile: () => state.hostile, isNPCKO: () => state.ko } };
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'hall_b', who: '' }), true);
    state.ko = true;
    assert.equal(hostileInPlayerRoom({ ...w, playerRoom: 'hall_b', who: '' }), false);
});
