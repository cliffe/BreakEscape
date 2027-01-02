// Room preload S3b: an NPC opening a door sends opener:'npc' and npcId (only with preload on), and a preview
// answer marks the room unpromoted. The player's own door handshake sends neither.
// Run with: node --test test/js/npc-opener-flag.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(), construct: () => anything()
});
globalThis.AudioContext = function () { return anything(); };
globalThis.Audio = function () { return anything(); };
globalThis.document = { querySelector: () => null };

const posts = [];
const noted = [];
let enabled = true;
let answer = { success: true, roomData: { id: 'far' } };
globalThis.window = {
    rooms: { far: { map: {} } },
    gameScenario: { rooms: { far: {} } },
    breakEscapeConfig: { gameId: 1 },
    eventDispatcher: { emit() {}, on() {} },
    roomPreload: { enabled: () => enabled, plans: () => enabled, noteHandshake: (id, r) => noted.push([id, r]) },
    ApiClient: { unlock: async (...a) => { posts.push(a); return answer; } }
};
globalThis.window.APIClient = globalThis.window.ApiClient;

const doors = await import(pathToFileURL(join(js, 'systems/doors.js')).href);

const door = () => ({ doorProperties: { roomId: 'near', connectedRoom: 'far', direction: 'north', locked: false, open: false, worldX: 0, worldY: 0 }, active: true, scene: {} });

test('an NPC opening a door sends opener and npcId when preload is on, and the answer is noted', async () => {
    posts.length = 0; noted.length = 0; enabled = true;
    const r = await doors.openRoomForNpc(door(), 'guard1', { loadOnly: true });
    assert.equal(r.ok, true);
    assert.equal(posts.length, 1);
    const [type, target, , method, extra] = posts[0];
    assert.equal(type, 'door'); assert.equal(target, 'far'); assert.equal(method, 'unlocked');
    assert.deepEqual(extra, { opener: 'npc', npcId: 'guard1' });
    assert.equal(noted[0][0], 'far');
});

test('with preload off the NPC handshake is exactly the old POST (no extra)', async () => {
    posts.length = 0; enabled = false;
    await doors.openRoomForNpc(door(), 'guard1', { loadOnly: true });
    assert.equal(posts.length, 1);
    assert.equal(posts[0][4], undefined);
});

test('a preview answer to an NPC opener is still a success for the NPC (it may walk through)', async () => {
    posts.length = 0; enabled = true;
    answer = { success: true, preview: true, promoted: false, roomData: { id: 'far' } };
    const r = await doors.openRoomForNpc(door(), 'guard1', { loadOnly: true });
    assert.equal(r.ok, true);
    answer = { success: true, roomData: { id: 'far' } };
});
